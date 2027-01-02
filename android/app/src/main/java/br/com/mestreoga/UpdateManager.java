package br.com.mestreoga;

import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Checks release information. Installation is handled by the user and Android. */
public final class UpdateManager {
    private final MainActivity activity;
    private final ExecutorService jobs=Executors.newSingleThreadExecutor();
    private volatile String downloadUrl="";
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
                c=(HttpURLConnection)new URL("https://cantos.umaamigaarquiteta.cloud/updates/latest.json").openConnection();
                c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(15000);c.setUseCaches(false);
                if(c.getResponseCode()!=200)throw new IOException();
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                try(InputStream in=c.getInputStream()){
                    byte[] b=new byte[4096];int n;
                    while((n=in.read(b))!=-1){if(out.size()+n>16384)throw new IOException();out.write(b,0,n);}
                }
                JSONObject j=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
                String name=j.getString("versionName");
                if(!name.matches("0\\.0\\.[0-9]{1,6}")||!j.getString("sha256").matches("[a-f0-9]{64}"))throw new IOException();
                int code=Integer.parseInt(name.substring(4));
                String url="https://cantos.umaamigaarquiteta.cloud/updates/ase-kwe-kesan-"+name+".apk";
                if(code!=j.getInt("versionCode")||!url.equals(j.getString("apkUrl")))throw new IOException();
                downloadUrl=code>BuildConfig.VERSION_CODE?url:"";
                event(downloadUrl.isEmpty()?"current":"available",downloadUrl.isEmpty()?"O aplicativo está atualizado.":"Atualização "+name+" disponível.");
            }catch(Exception e){downloadUrl="";event("error","Não foi possível consultar atualizações agora.");}
            finally{if(c!=null)c.disconnect();}
        });
    }
    @JavascriptInterface public void download(){
        String url=downloadUrl;
        if(closed||!url.matches("https://cantos\\.umaamigaarquiteta\\.cloud/updates/ase-kwe-kesan-0\\.0\\.[0-9]{1,6}\\.apk"))return;
        activity.runOnUiThread(()->{
            try{activity.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));event("opened","Download aberto no navegador.");}
            catch(Exception e){event("error","Não foi possível abrir o navegador.");}
        });
    }
    void close(){closed=true;jobs.shutdown();}
}
