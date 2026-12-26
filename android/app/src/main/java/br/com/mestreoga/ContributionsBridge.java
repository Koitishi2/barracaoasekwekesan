package br.com.mestreoga;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class ContributionsBridge {
    private final MainActivity activity;
    private final CloudSync cloud;
    private final ExecutorService jobs=Executors.newSingleThreadExecutor();
    private volatile boolean closed;
    ContributionsBridge(MainActivity a,CloudSync c){activity=a;cloud=c;}
    @JavascriptInterface public void request(int id,String path,String body){
        if(closed)return;
        jobs.execute(()->{
            int status=0;String result="{\"error\":\"Falha na conexão.\"}";
            HttpURLConnection c=null;
            try{
                if(path==null||!path.matches("/api/contributions/(me|report|admin/(list|user|payment|pix))(\\?[a-zA-Z0-9=&%-]*)?"))throw new IOException("Rota inválida.");
                String token=cloud.sessionToken();if(token.isEmpty())throw new IOException("Entre na sua conta.");
                c=(HttpURLConnection)new URL("https://cantos.umaamigaarquiteta.cloud"+path).openConnection();
                c.setConnectTimeout(12000);c.setReadTimeout(20000);c.setUseCaches(false);
                c.setRequestProperty("Authorization","Bearer "+token);c.setRequestProperty("Accept","application/json");
                if(body!=null&&!body.isEmpty()){
                    byte[] bytes=body.getBytes(StandardCharsets.UTF_8);if(bytes.length>8192)throw new IOException("Dados muito grandes.");
                    c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
                    c.setFixedLengthStreamingMode(bytes.length);try(OutputStream out=c.getOutputStream()){out.write(bytes);}
                }
                status=c.getResponseCode();InputStream stream=status>=400?c.getErrorStream():c.getInputStream();
                if(stream!=null)try(InputStream in=stream;ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)out.write(b,0,n);result=out.toString("UTF-8");
                }
            }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
            activity.contributionResult(id,status,result);
        });
    }
    @JavascriptInterface public void copy(String value){
        if(value==null||value.length()>1000)return;
        activity.runOnUiThread(()->{
            ClipboardManager cm=(ClipboardManager)activity.getSystemService(Context.CLIPBOARD_SERVICE);
            if(cm!=null)cm.setPrimaryClip(ClipData.newPlainText("Pix",value));
        });
    }
    void close(){closed=true;jobs.shutdown();}
}
