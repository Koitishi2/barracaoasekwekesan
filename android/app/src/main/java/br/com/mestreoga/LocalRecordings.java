package br.com.mestreoga;

import android.Manifest;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.AudioManager;
import android.media.MediaRecorder;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import org.json.JSONArray;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class LocalRecordings {
    private static final int RATE=16000, MAX_SECONDS=600;
    private final MainActivity activity;
    private final File directory;
    private final ExecutorService jobs=Executors.newSingleThreadExecutor();
    private volatile boolean recording=false;
    private volatile AudioRecord microphone;
    private volatile boolean monitoringLevel=false;
    private volatile boolean rhythmMode=false;
    private volatile boolean levelPermissionPending=false;
    private volatile boolean levelRequested=false;
    private volatile AudioRecord levelMicrophone;
    private volatile boolean closed=false;
    private Model model;
    private final Set<String> processing=new HashSet<>();
    private final Set<String> deleting=new HashSet<>();

    public LocalRecordings(MainActivity activity) {
        this.activity=activity;
        directory=new File(activity.getFilesDir(),"recordings");
        directory.mkdirs();
        System.setProperty("jna.library.path",activity.getApplicationInfo().nativeLibraryDir);
        System.setProperty("jna.nosys","true");
        File[] files=directory.listFiles();
        if(files!=null)for(File f:files) {
            if(f.getName().endsWith(".part"))f.delete();
            if(f.getName().endsWith(".json"))try {
                JSONObject o=read(f);
                if("transcribing".equals(o.optString("status"))) {
                    o.put("status","pending");
                    o.put("error","Transcrição interrompida. Tente novamente.");
                    write(f,o);
                }
            } catch(Exception ignored) {}
        }
    }
    private boolean valid(String id) { return id!=null&&id.matches("[a-f0-9]{32}"); }
    private File file(String id,String ext) { return new File(directory,id+ext); }
    private JSONObject read(File f) throws Exception {
        if(!f.isFile())throw new IOException("Gravação não encontrada.");
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        try(InputStream in=new FileInputStream(f)){copy(in,out);}
        return new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
    }
    private synchronized void write(File f,JSONObject o) throws Exception {
        File tmp=new File(f.getPath()+".tmp");
        try(FileOutputStream out=new FileOutputStream(tmp)) {
            out.write(o.toString().getBytes(StandardCharsets.UTF_8));
        }
        if(!tmp.renameTo(f))throw new IOException("Não foi possível salvar.");
    }
    private static void copy(InputStream in,OutputStream out) throws IOException {
        byte[] b=new byte[8192];int n;
        while((n=in.read(b))!=-1)out.write(b,0,n);
    }
    private void event(String type,String message) { event(type,message,null); }
    private void event(String type,String message,String id) {
        JSONObject o=new JSONObject();
        try {o.put("type",type);o.put("message",message);if(id!=null)o.put("id",id);}catch(Exception ignored){}
        activity.notifyRecordings(o.toString());
    }
    private void level(int peak) { JSONObject o=new JSONObject();try{o.put("type","level");o.put("percent",Math.max(0,Math.min(100,peak*100/32767)));}catch(Exception ignored){}activity.notifyRecordings(o.toString()); }
    private void trainingLevel(int percent) { JSONObject o=new JSONObject();try{o.put("type","trainingLevel");o.put("percent",Math.max(0,Math.min(100,percent)));}catch(Exception ignored){}activity.notifyRecordings(o.toString()); }
    private void rhythmEvent(String type,long time,String message) {
        JSONObject o=new JSONObject();try{o.put("type",type);o.put("time",time);o.put("message",message);}catch(Exception ignored){}
        activity.notifyRecordings(o.toString());
    }
    @JavascriptInterface public void startRhythmMonitor() {
        activity.runOnUiThread(()->{
            if(closed||recording||monitoringLevel||levelMicrophone!=null){rhythmEvent("rhythmError",0,"Microfone ocupado.");return;}
            rhythmMode=true;startLevelMonitor();
        });
    }
    @JavascriptInterface public void stopRhythmMonitor() {rhythmMode=false;stopLevelMonitor();}
    private void trainingStatus(String message) { if(rhythmMode)rhythmEvent("rhythmStatus",0,message); JSONObject o=new JSONObject();try{o.put("type","trainingStatus");o.put("message",message);}catch(Exception ignored){}activity.notifyRecordings(o.toString()); }
    @JavascriptInterface public void startLevelMonitor() {
        activity.runOnUiThread(new Runnable(){public void run(){
            if(closed)return;
            if(recording){trainingStatus("Pare a gravação antes de usar o detector de volume.");return;}
            levelRequested=true;
            if(activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
                if(levelPermissionPending)return;
                levelPermissionPending=true;
                activity.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},84);return;
            }
            startLevelCapture();
        }});
    }
    public boolean isMicrophonePermissionPending(){return levelPermissionPending;}
    public void levelPermissionResult(boolean granted) {
        levelPermissionPending=false;
        if(!levelRequested)return;
        if(granted)startLevelCapture();else {levelRequested=false;trainingStatus("Permissão do microfone negada. Você pode tentar novamente.");}
    }
    private synchronized void startLevelCapture() {
        if(activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){trainingStatus("Permissao de microfone necessaria.");return;}
        if(closed||recording||monitoringLevel||levelMicrophone!=null)return;
        try {
            int min=AudioRecord.getMinBufferSize(RATE,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
            if(min<=0)throw new IOException("Formato de áudio indisponível.");
            AudioRecord mic=new AudioRecord(MediaRecorder.AudioSource.MIC,RATE,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,Math.max(min,8192));
            if(mic.getState()!=AudioRecord.STATE_INITIALIZED){mic.release();throw new IOException("Microfone indisponível.");}
            levelMicrophone=mic;mic.startRecording();monitoringLevel=true;
            trainingStatus("Microfone ativo. Toque o atabaque para acompanhar o volume.");
            new Thread(new Runnable(){public void run(){monitorLevel(mic);}},"atabaque-level").start();
        }catch(Exception e){monitoringLevel=false;AudioRecord failed=levelMicrophone;levelMicrophone=null;if(failed!=null)try{failed.release();}catch(Exception ignored){}trainingStatus("Não foi possível ativar o microfone. Tente novamente.");}
    }
    private void monitorLevel(AudioRecord mic) {
        byte[] buffer=new byte[2048];long sentAt=0,lastHit=0;boolean loud=false;double noise=120;
        try {
            while(monitoringLevel&&!closed){
                int n=mic.read(buffer,0,buffer.length);if(n<=0){if(monitoringLevel)trainingStatus("Não foi possível ler o microfone. Tente novamente.");break;}
                long sum=0;int samples=0;for(int i=0;i+1<n;i+=2){int sample=(short)((buffer[i]&255)|((buffer[i+1]&255)<<8));sum+=(long)sample*sample;samples++;}
                if(rhythmMode&&samples>0){
                    double rms=Math.sqrt((double)sum/samples);
                    long t=android.os.SystemClock.elapsedRealtime();
                    double threshold=Math.max(500,noise*3.0);
                    if(rms>threshold&&!loud&&t-lastHit>180){loud=true;lastHit=t;rhythmEvent("rhythmHit",t,"");}
                    if(rms<threshold*.55)loud=false;
                    if(!loud)noise=noise*.97+Math.min(rms,threshold)*.03;
                }
                long now=System.currentTimeMillis();if(samples>0&&now-sentAt>=100){double rms=Math.sqrt((double)sum/samples);double db=20.0*Math.log10(Math.max(1.0,rms)/32767.0);trainingLevel((int)Math.round(Math.max(0,Math.min(100,(db+60.0)*100.0/60.0))));sentAt=now;}
            }
        }catch(Exception ignored){}
        finally{try{mic.stop();}catch(Exception ignored){}mic.release();synchronized(this){if(levelMicrophone==mic){levelMicrophone=null;monitoringLevel=false;}}}
    }
    @JavascriptInterface public void stopLevelMonitor() {
        levelRequested=false;rhythmMode=false;monitoringLevel=false;AudioRecord mic=levelMicrophone;if(mic!=null)try{mic.stop();}catch(Exception ignored){}
    }
    @JavascriptInterface public boolean isRecording(){return recording;}
    @JavascriptInterface public void start() {
        activity.runOnUiThread(new Runnable(){public void run(){
            if(closed||recording)return;
            if(activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED) {
                activity.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},83);
                return;
            }
            startCapture();
        }});
    }
    public void permissionResult(boolean granted) {
        if(granted)startCapture();
        else event("error","Permissão de microfone negada.");
    }
    private synchronized void startCapture() {
        if(activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){event("error","Permissao do microfone negada.");return;}
        if(recording||closed)return;
        try {
            int min=AudioRecord.getMinBufferSize(RATE,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
            if(min<=0)throw new IOException("Formato de áudio indisponível.");
            AudioManager audioManager=(AudioManager)activity.getSystemService(android.content.Context.AUDIO_SERVICE);
            String unprocessed=audioManager==null?null:audioManager.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED);
            int source="true".equalsIgnoreCase(unprocessed)?MediaRecorder.AudioSource.UNPROCESSED:MediaRecorder.AudioSource.MIC;
            AudioRecord mic=new AudioRecord(source,RATE,AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,Math.max(min,8192));
            if(mic.getState()!=AudioRecord.STATE_INITIALIZED){mic.release();throw new IOException("Microfone indisponível.");}
            microphone=mic;
            mic.startRecording();
            recording=true;
            final String id=UUID.randomUUID().toString().replace("-","");
            final long created=System.currentTimeMillis();
            event("recording","Gravando no celular.");
            new Thread(new Runnable(){public void run(){capture(id,created,mic);}},"capture").start();
        }catch(Exception e) {
            if(microphone!=null)try{microphone.release();}catch(Exception ignored){}
            microphone=null;recording=false;event("error","Falha ao iniciar o microfone: "+e.getMessage());
        }
    }
    private void capture(String id,long created,AudioRecord mic) {
        File part=file(id,".part");long bytes=0;
        try {
            try(RandomAccessFile out=new RandomAccessFile(part,"rw")) {
                out.write(new byte[44]);byte[] buf=new byte[4096];long meterAt=0;
                while(recording&&bytes<RATE*2L*MAX_SECONDS) {
                    int n=mic.read(buf,0,buf.length);
                    if(n<0){if(!recording)break;throw new IOException("Falha de leitura do microfone.");}
                    if(n>0){out.write(buf,0,n);bytes+=n;long now=System.currentTimeMillis();if(now-meterAt>=250){int peak=0;for(int i=0;i+1<n;i+=2){int sample=(short)((buf[i]&255)|((buf[i+1]&255)<<8));peak=Math.max(peak,Math.abs(sample));}level(peak);meterAt=now;}}
                }
                if(bytes<3200)throw new IOException("Gravação curta demais.");
                out.seek(0);wavHeader(out,bytes);
            }
            if(!part.renameTo(file(id,".wav")))throw new IOException("Falha ao salvar áudio.");
            JSONObject meta=new JSONObject();
            meta.put("id",id);meta.put("title","Gravação "+new java.text.SimpleDateFormat("dd/MM HH:mm",Locale.getDefault()).format(new Date(created)));
            meta.put("created",created);meta.put("updated",created);meta.put("schemaVersion",1);meta.put("syncState","local");meta.put("duration",bytes/(RATE*2.0));
            meta.put("status","pending");meta.put("rows",new JSONArray());meta.put("text","");
            write(file(id,".json"),meta);
            recording=false;
            event("saved","Áudio salvo no aparelho.",id);
            transcribe(id);
        }catch(Exception e) {
            part.delete();recording=false;event("error",e.getMessage()==null?"Falha na gravação.":e.getMessage());
        }finally {
            try{mic.stop();}catch(Exception ignored){}
            mic.release();microphone=null;recording=false;
        }
    }
    private static void le16(RandomAccessFile f,int v)throws IOException{f.write(v&255);f.write((v>>8)&255);}
    private static void le32(RandomAccessFile f,long v)throws IOException{le16(f,(int)v);le16(f,(int)(v>>16));}
    static void wavHeader(RandomAccessFile f,long bytes)throws IOException{
        f.writeBytes("RIFF");le32(f,36+bytes);f.writeBytes("WAVEfmt ");le32(f,16);
        le16(f,1);le16(f,1);le32(f,RATE);le32(f,RATE*2);le16(f,2);le16(f,16);
        f.writeBytes("data");le32(f,bytes);
    }
    @JavascriptInterface public void stop() {
        recording=false;
        AudioRecord mic=microphone;
        if(mic!=null)try{mic.stop();}catch(Exception ignored){}
    }
    public void pickerError(){event("error","Seletor de arquivos indisponível.");}
    @JavascriptInterface public void pickAudio() {
        activity.runOnUiThread(new Runnable(){public void run(){if(!closed&&!recording)activity.pickAudio();}});
    }
    public void importAudio(final Uri uri) {
        if(closed||recording||uri==null)return;
        final String id=UUID.randomUUID().toString().replace("-","");
        final long created=System.currentTimeMillis();
        event("importing","Preparando o áudio importado.");
        jobs.execute(new Runnable(){public void run(){
            File part=file(id,".part"),wav=file(id,".wav");
            try{
                String title=AudioImport.name(activity,uri);
                double duration=AudioImport.decode(activity,uri,part);
                if(!part.renameTo(wav))throw new IOException("Falha ao salvar o áudio.");
                JSONObject meta=new JSONObject();
                meta.put("id",id);meta.put("title",title);meta.put("created",created);meta.put("updated",created);
                meta.put("schemaVersion",1);meta.put("syncState","local");meta.put("duration",duration);
                meta.put("source","import");meta.put("status","pending");meta.put("rows",new JSONArray());meta.put("text","");
                write(file(id,".json"),meta);
                event("saved","Áudio importado e salvo no aparelho.",id);
                transcribe(id);
            }catch(Throwable e){
                part.delete();wav.delete();
                event("error",e.getMessage()==null?"Não foi possível importar este formato.":e.getMessage());
            }
        }});
    }
    @JavascriptInterface public String list() {
        JSONArray a=new JSONArray();List<JSONObject> entries=new ArrayList<>();
        File[] files=directory.listFiles();
        if(files!=null)for(File f:files)if(f.getName().endsWith(".json"))try{entries.add(read(f));}catch(Exception ignored){}
        Collections.sort(entries,new Comparator<JSONObject>(){public int compare(JSONObject x,JSONObject y){return Long.compare(y.optLong("created"),x.optLong("created"));}});
        for(JSONObject o:entries)a.put(o);
        return a.toString();
    }
    @JavascriptInterface public String get(String id) {
        try{return valid(id)?read(file(id,".json")).toString():"{}";}catch(Exception e){return "{}";}
    }
    private boolean locked(String id){try{JSONObject o=read(file(id,".json"));return o.optBoolean("published")&&"synced".equals(o.optString("syncState"));}catch(Exception e){return true;}}
    private synchronized File modelDirectory() throws Exception {
        File dest=new File(activity.getFilesDir(),"vosk-pt-v1");
        File marker=new File(dest,".ready");
        if(marker.isFile())return dest;
        File tmp=new File(activity.getFilesDir(),"vosk-pt-tmp");
        remove(tmp);tmp.mkdirs();
        try(ZipInputStream zip=new ZipInputStream(activity.getAssets().open("vosk-pt.zip"))) {
            ZipEntry e;
            while((e=zip.getNextEntry())!=null) {
                String name=e.getName();
                int slash=name.indexOf('/');
                if(slash<0||slash==name.length()-1)continue;
                File target=new File(tmp,name.substring(slash+1));
                if(!target.getCanonicalPath().startsWith(tmp.getCanonicalPath()+File.separator))throw new IOException("Modelo inválido.");
                if(e.isDirectory()){target.mkdirs();continue;}
                target.getParentFile().mkdirs();
                try(FileOutputStream out=new FileOutputStream(target)){copy(zip,out);}
            }
        }
        new File(tmp,".ready").createNewFile();
        remove(dest);
        if(!tmp.renameTo(dest))throw new IOException("Falha ao preparar o modelo.");
        return dest;
    }
    private static void remove(File f) {
        if(f.isDirectory()){File[] children=f.listFiles();if(children!=null)for(File c:children)remove(c);}
        f.delete();
    }
    @JavascriptInterface public synchronized void transcribe(final String id) {
        if(!valid(id)||locked(id)||closed||processing.contains(id)||deleting.contains(id)||!file(id,".wav").isFile())return;
        processing.add(id);
        try{JSONObject o=read(file(id,".json"));o.put("status","transcribing");o.put("error","");write(file(id,".json"),o);}
        catch(Exception e){processing.remove(id);return;}
        event("transcribing","Enviando áudio ao servidor para transcrição aprimorada.");
        jobs.execute(new Runnable(){public void run(){
            try {
                try {
                    JSONObject cloud=transcribeOnServer(file(id,".wav"));JSONArray cloudRows=cloud.optJSONArray("rows");
                    if(cloudRows!=null&&cloudRows.length()>0){
                        synchronized(LocalRecordings.this){JSONObject o=read(file(id,".json"));o.put("rawRows",new JSONArray(cloudRows.toString()));int fixes=DomainTerms.correct(cloudRows);o.put("domainCorrections",fixes);o.put("rows",cloudRows);o.put("text",rowText(cloudRows));o.put("transcriptionEngine",cloud.optString("engine","gemini-transcribe-1"));o.put("status","ready");o.put("error","");write(file(id,".json"),o);}
                        event("ready","Transcrição aprimorada pelo Gemini no servidor. Revise os versos.");return;
                    }
                    throw new IOException("O servidor não retornou versos.");
                } catch(Exception remoteError) {
                    if(!BuildConfig.OFFLINE_VOSK)throw new IOException("Servidor indisponível. Tente novamente quando houver conexão.",remoteError);
                    event("transcribing","Servidor indisponível. Usando transcrição offline neste aparelho.");
                }
                if(model==null)model=new Model(modelDirectory().getAbsolutePath());
                JSONArray words=new JSONArray();
                try(Recognizer rec=new Recognizer(model,RATE);InputStream in=new FileInputStream(file(id,".wav"))) {
                    rec.setWords(true);
                    for(int i=0;i<44;i++)if(in.read()<0)throw new IOException("Áudio inválido.");
                    byte[] buf=new byte[4096];int n;
                    while((n=in.read(buf))!=-1)if(rec.acceptWaveForm(buf,n))appendWords(words,rec.getResult());
                    appendWords(words,rec.getFinalResult());
                }
                JSONArray rows=group(words);
                synchronized(LocalRecordings.this) {
                    JSONObject o=read(file(id,".json"));o.put("rawRows",new JSONArray(rows.toString()));
                    int corrections=DomainTerms.correct(rows);o.put("domainCorrections",corrections);
                    o.put("rows",rows);o.put("text",rowText(rows));
                    o.put("transcriptionEngine","vosk-local");
                    o.put("status",rows.length()>0?"ready":"pending");
                    o.put("error",rows.length()>0?"":"Nenhuma fala reconhecida. Edite os versos manualmente.");
                    write(file(id,".json"),o);
                }
                event("ready","Transcrição concluída. Revise os versos.");
            }catch(Throwable e) {
                synchronized(LocalRecordings.this) {
                    try{JSONObject o=read(file(id,".json"));o.put("status","pending");
                        o.put("error","Transcrição indisponível. Tente novamente ou edite manualmente.");write(file(id,".json"),o);
                    }catch(Exception ignored){}
                }
                event("error","Não foi possível transcrever. O áudio continua salvo.");
            }finally {synchronized(LocalRecordings.this){processing.remove(id);}}
        }});
    }
    private JSONObject transcribeOnServer(File audio)throws Exception {
        HttpURLConnection c=(HttpURLConnection)new URL("https://cantos.umaamigaarquiteta.cloud/api/transcribe").openConnection();
        c.setRequestMethod("POST");c.setConnectTimeout(20000);c.setReadTimeout(130000);c.setDoOutput(true);
        c.setRequestProperty("Content-Type","audio/wav");c.setFixedLengthStreamingMode(audio.length());
        try(FileInputStream in=new FileInputStream(audio);OutputStream out=c.getOutputStream()){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);}
        int status=c.getResponseCode();InputStream stream=status>=400?c.getErrorStream():c.getInputStream();ByteArrayOutputStream result=new ByteArrayOutputStream();
        if(stream!=null)try(InputStream in=stream){copy(in,result);}String body=new String(result.toByteArray(),StandardCharsets.UTF_8);
        if(status!=200){try{throw new IOException(new JSONObject(body).optString("error","Transcrição do servidor indisponível."));}catch(org.json.JSONException ignored){throw new IOException("Transcrição do servidor indisponível (HTTP "+status+").");}}
        JSONObject response=new JSONObject(body);JSONArray rows=response.optJSONArray("rows");if(rows==null||rows.length()==0)throw new IOException("O servidor não retornou versos.");return response;
    }
    private static void appendWords(JSONArray all,String result)throws Exception {
        JSONArray r=new JSONObject(result).optJSONArray("result");
        if(r!=null)for(int i=0;i<r.length();i++)all.put(r.getJSONObject(i));
    }
    private static JSONArray group(JSONArray words)throws Exception {
        JSONArray rows=new JSONArray();List<JSONObject> part=new ArrayList<>();
        for(int i=0;i<words.length();i++) {
            JSONObject w=words.getJSONObject(i);
            if(!part.isEmpty()&&(w.getDouble("start")-part.get(part.size()-1).getDouble("end")>0.9||part.size()>=7)){
                rows.put(row(part));part.clear();
            }
            part.add(w);
        }
        if(!part.isEmpty())rows.put(row(part));
        return rows;
    }
    private static JSONObject row(List<JSONObject> part)throws Exception {
        JSONObject r=new JSONObject();JSONArray words=new JSONArray();StringBuilder text=new StringBuilder();
        for(JSONObject w:part){if(text.length()>0)text.append(' ');text.append(w.getString("word"));words.put(w);}
        r.put("start",part.get(0).getDouble("start"));r.put("end",part.get(part.size()-1).getDouble("end"));
        r.put("text",text.toString());r.put("words",words);return r;
    }
    private static String rowText(JSONArray rows)throws Exception {
        StringBuilder b=new StringBuilder();
        for(int i=0;i<rows.length();i++){if(i>0)b.append('\n');b.append(rows.getJSONObject(i).getString("text"));}
        return b.toString();
    }
    @JavascriptInterface public synchronized String rename(String id,String title) {
        try {
            if(!valid(id))throw new Exception("Gravação inválida.");
            if(locked(id))throw new Exception("Este canto já foi sincronizado. Somente o administrador pode alterá-lo no site.");
            String t=title.trim();
            if(t.isEmpty()||t.length()>120)throw new Exception("Informe um nome de até 120 caracteres.");
            JSONObject o=read(file(id,".json"));o.put("title",t);
            o.put("updated",System.currentTimeMillis());o.put("syncState","local");
            write(file(id,".json"),o);return "";
        }catch(Exception e){return e.getMessage()==null?"Falha ao renomear.":e.getMessage();}
    }
    @JavascriptInterface public synchronized String publish(String id,String title,String singer,String category) {
        try {
            if(!valid(id)||processing.contains(id))throw new Exception("Aguarde a transcrição.");
            if(locked(id))throw new Exception("Este canto já foi sincronizado. Somente o administrador pode alterá-lo no site.");
            String t=title.trim(),who=singer.trim();
            if(t.isEmpty()||t.length()>120||who.isEmpty()||who.length()>120)
                throw new Exception("Informe o nome do canto e quem cantou, até 120 caracteres.");
            if(!Arrays.asList("Exu","Pombagira","Preto Velho","Ritos","Orixá","Vodum","Outros").contains(category))
                throw new Exception("Selecione uma categoria.");
            JSONObject o=read(file(id,".json"));o.put("title",t);o.put("singer",who);o.put("category",category);
            o.put("published",true);o.put("updated",System.currentTimeMillis());o.put("syncState","local");
            write(file(id,".json"),o);return "";
        }catch(Exception e){return e.getMessage()==null?"Falha ao adicionar.":e.getMessage();}
    }
    File audioFile(String id) { return valid(id)?file(id,".wav"):null; }
    synchronized void markSynced(String id,JSONObject response)throws Exception {
        JSONObject o=read(file(id,".json"));o.put("syncState","synced");o.put("serverRevision",response.optInt("revision",1));
        o.put("serverSha",response.optString("sha256"));o.put("updated",System.currentTimeMillis());write(file(id,".json"),o);
    }
    synchronized void refreshSyncedMetadata(JSONObject meta)throws Exception {
        String id=meta.getString("id");if(!valid(id))throw new IOException("Identificador inválido.");
        File localFile=file(id,".json");if(!localFile.isFile())return;
        JSONObject old=read(localFile);
        if(!"synced".equals(old.optString("syncState")) || !old.optString("serverSha").equals(meta.optString("sha256")))return;
        JSONObject o=new JSONObject(meta.toString());JSONArray rows=o.optJSONArray("rows");
        if(rows!=null)o.put("text",rowText(rows));
        o.put("published",true);o.put("status","ready");o.put("syncState","synced");
        o.put("serverRevision",meta.optInt("revision",1));o.put("serverSha",meta.optString("sha256"));
        o.put("created",old.optLong("created",System.currentTimeMillis()));
        write(localFile,o);
    }
    synchronized void importSynced(JSONObject meta,File source)throws Exception {
        String id=meta.getString("id");if(!valid(id))throw new IOException("Identificador remoto inválido.");
        File target=file(id,".wav");if(!source.renameTo(target)){try(FileInputStream in=new FileInputStream(source);FileOutputStream out=new FileOutputStream(target)){copy(in,out);}}
        JSONObject o=new JSONObject(meta.toString());if(o.optJSONArray("rows")!=null)o.put("text",rowText(o.getJSONArray("rows")));o.put("published",true);o.put("status","ready");o.put("syncState","synced");
        o.put("serverRevision",meta.optInt("revision",1));o.put("serverSha",meta.optString("sha256"));o.put("created",meta.optLong("created",System.currentTimeMillis()));
        write(file(id,".json"),o);
    }
    synchronized boolean importBackup(JSONObject meta,File source)throws Exception {
        String id=meta.getString("id");if(!valid(id))throw new IOException("Identificador do backup inválido.");
        if(file(id,".json").exists()||file(id,".wav").exists())return false;
        try(FileInputStream in=new FileInputStream(source);FileOutputStream out=new FileOutputStream(file(id,".wav"))){copy(in,out);}
        JSONObject restored=new JSONObject(meta.toString());restored.put("id",id);restored.put("published",false);restored.put("syncState","local");restored.put("status","ready");restored.put("source","backup");restored.put("updated",System.currentTimeMillis());restored.remove("serverRevision");restored.remove("serverSha");write(file(id,".json"),restored);return true;
    }
    @JavascriptInterface public synchronized String unpublish(String id) {
        try {
            if(!valid(id)||processing.contains(id))throw new Exception("Aguarde a transcrição.");
            if(locked(id))throw new Exception("Cantos sincronizados só podem ser removidos pelo administrador no site.");
            JSONObject o=read(file(id,".json"));o.put("published",false);o.put("updated",System.currentTimeMillis());
            write(file(id,".json"),o);return "";
        }catch(Exception e){return e.getMessage()==null?"Falha ao remover do catálogo.":e.getMessage();}
    }
    @JavascriptInterface public synchronized String restoreRaw(String id) {
        try {
            if(!valid(id)||processing.contains(id))throw new Exception("Aguarde a transcrição.");
            if(locked(id))throw new Exception("Este canto já foi sincronizado. Somente o administrador pode alterá-lo no site.");
            JSONObject o=read(file(id,".json"));JSONArray raw=o.optJSONArray("rawRows");
            if(raw==null)throw new Exception("Transcrição original indisponível.");
            o.put("rows",raw);o.put("text",rowText(raw));o.put("domainCorrections",0);
            o.put("status",raw.length()>0?"ready":"pending");o.put("updated",System.currentTimeMillis());o.put("syncState","local");
            write(file(id,".json"),o);return "";
        }catch(Exception e){return e.getMessage()==null?"Falha ao restaurar.":e.getMessage();}
    }
    @JavascriptInterface public synchronized String save(String id,String title,String json) {
        try {
            if(!valid(id)||processing.contains(id))throw new Exception("Aguarde a transcrição.");
            if(locked(id))throw new Exception("Este canto já foi sincronizado. Somente o administrador pode alterá-lo no site.");
            JSONObject o=read(file(id,".json"));JSONArray rows=new JSONArray(json);
            double duration=o.getDouble("duration"),last=-1;
            for(int i=0;i<rows.length();i++){
                JSONObject r=rows.getJSONObject(i);double start=r.getDouble("start"),end=r.getDouble("end");
                if(start<0||start<last||end<=start||end>duration+0.05||r.optString("text").trim().isEmpty())
                    throw new Exception("Tempos inválidos.");
                last=end;
            }
            String t=title.trim();if(t.isEmpty()||t.length()>120)throw new Exception("Informe um título de até 120 caracteres.");
            o.put("title",t);o.put("rows",rows);o.put("text",rowText(rows));o.put("status","ready");o.put("error","");o.put("updated",System.currentTimeMillis());o.put("syncState","local");
            write(file(id,".json"),o);return "";
        }catch(Exception e){return e.getMessage()==null?"Falha ao salvar.":e.getMessage();}
    }
    @JavascriptInterface public synchronized String delete(String id) {
        if(!valid(id)||processing.contains(id))return "Aguarde a transcrição.";
        if(locked(id))return "Cantos sincronizados só podem ser removidos pelo administrador no site.";
        deleting.add(id);
        boolean ok=file(id,".json").delete();
        if(ok)file(id,".wav").delete();
        deleting.remove(id);
        return ok?"":"Não foi possível excluir.";
    }
    public WebResourceResponse audioResponse(WebResourceRequest request) {
        Uri uri=request.getUrl();
        if(!"https".equals(uri.getScheme())||!"recordings.local".equals(uri.getHost()))return null;
        try {
            List<String> parts=uri.getPathSegments();
            if(parts.size()!=2||!"audio".equals(parts.get(0))||!parts.get(1).endsWith(".wav"))throw new IOException();
            String id=parts.get(1).substring(0,parts.get(1).length()-4);
            if(!valid(id))throw new IOException();
            File f=file(id,".wav");long length=f.length();
            if(!f.isFile()||length<44)throw new IOException();
            long start=0,end=length-1;boolean partial=false;
            String range=null;
            for(Map.Entry<String,String> h:request.getRequestHeaders().entrySet())
                if(h.getKey().equalsIgnoreCase("Range"))range=h.getValue();
            if(range!=null&&range.matches("bytes=\\d+-\\d*")) {
                String[] pair=range.substring(6).split("-",-1);
                start=Long.parseLong(pair[0]);if(!pair[1].isEmpty())end=Math.min(end,Long.parseLong(pair[1]));
                if(start>=length||end<start)throw new IOException();
                partial=true;
            }
            final RandomAccessFile raf=new RandomAccessFile(f,"r");raf.seek(start);
            final long count=end-start+1;
            InputStream stream=new InputStream(){
                long remaining=count;
                public int read()throws IOException{if(remaining<=0)return -1;int b=raf.read();if(b>=0)remaining--;return b;}
                public int read(byte[] b,int off,int len)throws IOException{
                    if(remaining<=0)return -1;int n=raf.read(b,off,(int)Math.min(len,remaining));if(n>0)remaining-=n;return n;
                }
                public void close()throws IOException{raf.close();}
            };
            Map<String,String> headers=new HashMap<>();headers.put("Accept-Ranges","bytes");
            headers.put("Content-Length",Long.toString(count));
            headers.put("Cache-Control","no-store");
            if(partial)headers.put("Content-Range","bytes "+start+"-"+end+"/"+length);
            return new WebResourceResponse("audio/wav",null,partial?206:200,partial?"Partial Content":"OK",headers,stream);
        }catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.<String,String>emptyMap(),new ByteArrayInputStream(new byte[0]));}
    }
    public void close() {
        closed=true;stop();stopLevelMonitor();jobs.shutdown();
        // Model is kept alive until queued transcription work has finished.
        if(!jobs.isTerminated())new Thread(new Runnable(){public void run(){
            try{jobs.awaitTermination(30,java.util.concurrent.TimeUnit.MINUTES);}catch(InterruptedException ignored){}
            if(model!=null){model.close();model=null;}
        }},"close-model").start();
        else if(model!=null){model.close();model=null;}
    }
}
