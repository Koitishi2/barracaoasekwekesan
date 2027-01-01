package br.com.mestreoga;

import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class UpdateManager {
    private static final String API="https://api.github.com/repos/Koitishi2/barracaoasekwekesan/releases/latest";
    private static final String PAGE="https://github.com/Koitishi2/barracaoasekwekesan/releases/tag/android-v";
    private final MainActivity activity;
    private final ExecutorService jobs=Executors.newSingleThreadExecutor();
    private volatile String version="";
    private volatile boolean closed;
    UpdateManager(MainActivity activity){this.activity=activity;}
    private void event(String type,String message){
        try{JSONObject j=new JSONObject();j.put("type",type);j.put("message",message);activity.notifyUpdate(j.toString());}
        catch(Exception ignored){}
    }
    @JavascriptInterface public void check(){
        if(closed)return;
        jobs.execute(()->{
            HttpURLConnection c=null;
            try{
                c=(HttpURLConnection)new URL(API).openConnection();
                c.setConnectTimeout(12000);c.setReadTimeout(15000);
                c.setRequestProperty("User-Agent","AseKweKesan-Android");
                if(c.getResponseCode()!=200)return;
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                try(InputStream in=c.getInputStream()){byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){if(out.size()+n>131072)return;out.write(b,0,n);}}
                JSONObject j=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
                String tag=j.optString("tag_name");
                if(j.optBoolean("draft")||j.optBoolean("prerelease")||!tag.matches("android-v0\\.0\\.[0-9]{1,6}"))return;
                String name=tag.substring("android-v".length());
                int code=Integer.parseInt(name.substring("0.0.".length()));
                if(code>BuildConfig.VERSION_CODE){version=name;event("available","Versão "+name+" disponível no GitHub.");}
            }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
        });
    }
    @JavascriptInterface public void download(){
        String name=version;
        if(closed||!name.matches("0\\.0\\.[0-9]{1,6}"))return;
        activity.runOnUiThread(()->{
            try{activity.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(PAGE+name)));}
            catch(Exception e){event("downloadError","Não foi possível abrir a página da versão.");}
        });
    }
    @JavascriptInterface public void install(){download();}
    void close(){closed=true;jobs.shutdown();}
}
