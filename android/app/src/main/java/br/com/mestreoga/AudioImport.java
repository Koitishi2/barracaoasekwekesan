package br.com.mestreoga;

import android.content.Context;
import android.database.Cursor;
import android.media.AudioFormat;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.net.Uri;
import android.provider.OpenableColumns;
import java.io.*;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Decode any audio track supported by the device into mono 16 kHz PCM WAV. */
final class AudioImport {
    static final int RATE=16000, MAX_SECONDS=1800;
    static String name(Context context,Uri uri) {
        String name="Áudio importado";
        try(Cursor c=context.getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
            if(c!=null&&c.moveToFirst()&&c.getString(0)!=null)name=c.getString(0);
        }catch(Exception ignored){}
        name=name.replaceFirst("\\.[A-Za-z0-9]{1,8}$","").trim();
        return name.isEmpty()?"Áudio importado":name.substring(0,Math.min(120,name.length()));
    }
    static double decode(Context context,Uri uri,File output) throws Exception {
        MediaExtractor extractor=new MediaExtractor();MediaCodec codec=null;
        long samples=0;
        try {
            extractor.setDataSource(context,uri,null);
            MediaFormat format=null;
            for(int i=0;i<extractor.getTrackCount();i++){
                MediaFormat f=extractor.getTrackFormat(i);
                String mime=f.getString(MediaFormat.KEY_MIME);
                if(mime!=null&&mime.startsWith("audio/")){format=f;extractor.selectTrack(i);break;}
            }
            if(format==null)throw new IOException("O arquivo não contém uma faixa de áudio.");
            if(format.containsKey(MediaFormat.KEY_DURATION)&&format.getLong(MediaFormat.KEY_DURATION)>MAX_SECONDS*1000000L)
                throw new IOException("O áudio excede o limite de 30 minutos.");
            String mime=format.getString(MediaFormat.KEY_MIME);
            codec=MediaCodec.createDecoderByType(mime);codec.configure(format,null,null,0);codec.start();
            boolean inputDone=false,outputDone=false;
            int rate=format.getInteger(MediaFormat.KEY_SAMPLE_RATE),channels=format.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            int encoding=AudioFormat.ENCODING_PCM_16BIT;
            long bucketRemaining=rate,bucketSum=0,lastProgress=System.nanoTime();
            try(BufferedOutputStream out=new BufferedOutputStream(new FileOutputStream(output),65536)){
                out.write(new byte[44]);
                MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
                while(!outputDone){
                    if(Thread.currentThread().isInterrupted())throw new IOException("Importação interrompida.");
                    if(!inputDone){
                        int index=codec.dequeueInputBuffer(10000);
                        if(index>=0){
                            lastProgress=System.nanoTime();
                            ByteBuffer input=codec.getInputBuffer(index);
                            if(input==null)throw new IOException("Falha no decodificador.");
                            int size=extractor.readSampleData(input,0);
                            if(size<0){codec.queueInputBuffer(index,0,0,0,MediaCodec.BUFFER_FLAG_END_OF_STREAM);inputDone=true;}
                            else {codec.queueInputBuffer(index,0,size,Math.max(0,extractor.getSampleTime()),0);extractor.advance();}
                        }
                    }
                    int index=codec.dequeueOutputBuffer(info,10000);
                    if(index>=0)lastProgress=System.nanoTime();
                    if(System.nanoTime()-lastProgress>30000000000L)throw new IOException("O decodificador não respondeu.");
                    if(index==MediaCodec.INFO_OUTPUT_FORMAT_CHANGED){
                        MediaFormat f=codec.getOutputFormat();
                        rate=f.getInteger(MediaFormat.KEY_SAMPLE_RATE);channels=f.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                        encoding=f.containsKey(MediaFormat.KEY_PCM_ENCODING)?f.getInteger(MediaFormat.KEY_PCM_ENCODING):AudioFormat.ENCODING_PCM_16BIT;
                        bucketRemaining=rate;bucketSum=0;
                    }else if(index>=0){
                        ByteBuffer b=codec.getOutputBuffer(index);
                        if(b!=null&&info.size>0){
                            b.position(info.offset);b.limit(info.offset+info.size);b=b.slice().order(ByteOrder.LITTLE_ENDIAN);
                            int width=encoding==AudioFormat.ENCODING_PCM_16BIT?2:encoding==AudioFormat.ENCODING_PCM_FLOAT?4:
                                encoding==AudioFormat.ENCODING_PCM_8BIT?1:encoding==21?3:encoding==22?4:0;
                            if(width==0||channels<1||rate<1)throw new IOException("PCM não suportado pelo aparelho.");
                            while(b.remaining()>=width*channels){
                                long sum=0;
                                for(int c=0;c<channels;c++){
                                    int v;
                                    if(encoding==AudioFormat.ENCODING_PCM_FLOAT)v=(int)(Math.max(-1f,Math.min(1f,b.getFloat()))*32767);
                                    else if(width==1)v=((b.get()&255)-128)<<8;
                                    else if(width==2)v=b.getShort();
                                    else if(width==3){int x=(b.get()&255)|((b.get()&255)<<8)|(b.get()<<16);v=x>>8;}
                                    else v=b.getInt()>>16;
                                    sum+=v;
                                }
                                int mono=(int)(sum/channels);
                                // Integrate source samples over each output interval. This is an
                                // anti-aliasing box resampler, unlike point-sampling which folds
                                // high-frequency percussion into the speech band.
                                long inputRemaining=RATE;
                                while(inputRemaining>0){
                                    long piece=Math.min(inputRemaining,bucketRemaining);
                                    bucketSum+=(long)mono*piece;inputRemaining-=piece;bucketRemaining-=piece;
                                    if(bucketRemaining==0){
                                        if(samples>=RATE*(long)MAX_SECONDS)throw new IOException("O áudio excede o limite de 30 minutos.");
                                        int resampled=(int)Math.round(bucketSum/(double)rate);resampled=Math.max(-32768,Math.min(32767,resampled));
                                        out.write(resampled&255);out.write((resampled>>8)&255);samples++;bucketSum=0;bucketRemaining=rate;
                                    }
                                }
                            }
                        }
                        outputDone=(info.flags&MediaCodec.BUFFER_FLAG_END_OF_STREAM)!=0;
                        codec.releaseOutputBuffer(index,false);
                    }
                }
                if(samples<1600)throw new IOException("Áudio curto demais.");
            }
            try(RandomAccessFile wav=new RandomAccessFile(output,"rw")){wav.seek(0);LocalRecordings.wavHeader(wav,samples*2);}
            return samples/(double)RATE;
        }finally{
            if(codec!=null){try{codec.stop();}catch(Exception ignored){}codec.release();}
            extractor.release();
        }
    }
}
