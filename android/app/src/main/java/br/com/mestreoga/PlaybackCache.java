package br.com.mestreoga;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;

/** Downloads and verifies a complete audio copy before the WebView reads ranges. */
final class PlaybackCache {
    private static final String BASE="https://cantos.umaamigaarquiteta.cloud";
    private static final long MAX_FILE=64L*1024*1024, MAX_CACHE=128L*1024*1024;
    private final File dir;
    private final Map<String,File> ready=new HashMap<>();
    private final Map<String,Long> checked=new HashMap<>();
    PlaybackCache(Context context){dir=new File(context.getCacheDir(),"playback-audio");}

    private HttpURLConnection connection(String path)throws IOException {
        HttpURLConnection c=(HttpURLConnection)new URL(BASE+path).openConnection();
        c.setConnectTimeout(15000);c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(false);
        if(c.getResponseCode()!=200){c.disconnect();throw new IOException("Audio indisponível");}
        return c;
    }
    private static String hex(byte[] data){
        StringBuilder b=new StringBuilder();for(byte x:data)b.append(String.format(java.util.Locale.ROOT,"%02x",x&255));return b.toString();
    }
    private static String checksum(File f)throws Exception{
        MessageDigest md=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new FileInputStream(f)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)md.update(b,0,n);}
        return hex(md.digest());
    }
    private synchronized File prepare(String id)throws Exception{
        File cached=ready.get(id);
        if(cached!=null&&cached.isFile()&&System.currentTimeMillis()-checked.getOrDefault(id,0L)<60000){cached.setLastModified(System.currentTimeMillis());return cached;}
        if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("Cache indisponível");
        HttpURLConnection meta=connection("/api/songs/"+id);
        JSONObject info;
        try(InputStream in=meta.getInputStream()){
            ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;
            while((n=in.read(b))!=-1){if(out.size()+n>2*1024*1024)throw new IOException();out.write(b,0,n);}
            info=new JSONObject(out.toString("UTF-8"));
        }finally{meta.disconnect();}
        String sha=info.optString("streamSha256");
        long expected=info.optLong("streamBytes",0);
        if(!sha.matches("[a-f0-9]{64}")||expected<=0||expected>MAX_FILE)throw new IOException("Áudio sem verificação");
        File target=new File(dir,sha+".m4a");
        if(target.isFile()&&target.length()==expected&&sha.equals(checksum(target))){
            checked.put(id,System.currentTimeMillis());ready.put(id,target);target.setLastModified(System.currentTimeMillis());return target;
        }
        File tmp=File.createTempFile("download-",".part",dir);
        HttpURLConnection audio=null;
        try{
            audio=connection("/api/songs/"+id+"/audio?format=aac");
            try(InputStream in=audio.getInputStream();OutputStream out=new FileOutputStream(tmp)){
                byte[] b=new byte[65536];int n;long total=0;
                while((n=in.read(b))!=-1){total+=n;if(total>expected)throw new IOException();out.write(b,0,n);}
            }
            if(tmp.length()!=expected||!sha.equals(checksum(tmp)))throw new IOException("Áudio incompleto");
            if(target.exists()&&!target.delete())throw new IOException();
            if(!tmp.renameTo(target))throw new IOException();
            checked.put(id,System.currentTimeMillis());ready.put(id,target);trim(target);return target;
        }finally{if(audio!=null)audio.disconnect();if(tmp.exists())tmp.delete();}
    }
    private void trim(File keep){
        File[] files=dir.listFiles((d,n)->n.endsWith(".m4a"));if(files==null)return;
        java.util.Arrays.sort(files,(a,b)->Long.compare(a.lastModified(),b.lastModified()));
        long total=0;for(File f:files)total+=f.length();
        for(File f:files)if(!f.equals(keep)&&total>MAX_CACHE){long size=f.length();if(f.delete())total-=size;}
    }
    WebResourceResponse response(WebResourceRequest request){
        Uri u=request.getUrl();
        if(!"https".equals(u.getScheme())||!"cantos.umaamigaarquiteta.cloud".equals(u.getHost())||
            u.getPath()==null||!u.getPath().matches("/api/songs/[a-f0-9]{32}/audio")||
            !"format=aac".equals(u.getQuery())||!"GET".equals(request.getMethod()))return null;
        try{
            String id=u.getPathSegments().get(2);
            File file=prepare(id);long size=file.length(),start=0,end=size-1;boolean partial=false;
            String range=null;
            for(Map.Entry<String,String> h:request.getRequestHeaders().entrySet())
                if("Range".equalsIgnoreCase(h.getKey()))range=h.getValue();
            if(range!=null){
                if(!range.matches("bytes=\\d+-\\d*"))return error(416,"Range Not Satisfiable");
                String[] pair=range.substring(6).split("-",-1);start=Long.parseLong(pair[0]);
                if(!pair[1].isEmpty())end=Math.min(end,Long.parseLong(pair[1]));
                if(start>=size||end<start)return error(416,"Range Not Satisfiable");partial=true;
            }
            final RandomAccessFile f=new RandomAccessFile(file,"r");f.seek(start);
            final long count=end-start+1;
            InputStream stream=new InputStream(){
                long remaining=count;
                public int read()throws IOException{if(remaining<=0)return -1;int v=f.read();if(v>=0)remaining--;return v;}
                public int read(byte[] b,int off,int len)throws IOException{
                    if(len==0)return 0;if(remaining<=0)return -1;
                    int n=f.read(b,off,(int)Math.min(len,remaining));if(n>0)remaining-=n;return n;
                }
                public void close()throws IOException{f.close();}
            };
            Map<String,String> headers=new HashMap<>();
            headers.put("Accept-Ranges","bytes");headers.put("Content-Length",Long.toString(count));
            if(partial)headers.put("Content-Range","bytes "+start+"-"+end+"/"+size);
            return new WebResourceResponse("audio/mp4",null,partial?206:200,partial?"Partial Content":"OK",headers,stream);
        }catch(Exception e){return error(503,"Audio Unavailable");}
    }
    private WebResourceResponse error(int status,String reason){
        return new WebResourceResponse("text/plain","UTF-8",status,reason,new HashMap<>(),new ByteArrayInputStream(new byte[0]));
    }
}
