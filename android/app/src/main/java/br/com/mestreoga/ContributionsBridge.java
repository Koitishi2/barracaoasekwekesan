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
                boolean learning=path!=null&&path.matches("/api/learning/(home|profile|admin|start|complete|record|playlist|playlists|listen/start|listen/tick)(\\?[a-zA-Z0-9=&%-]*)?");
                boolean recovery=path!=null&&path.matches("/api/recovery/((link|reset)/(start|finish)|admin-reset)");
                if(!recovery&&!learning&&(path==null||!path.matches("/api/contributions/(me|report|intent|pix|reminders/read|admin/(list|user|payment|pix|deadline|remove|receipt|history|import|person-deadline))(\\?[a-zA-Z0-9=&%-]*)?")))throw new IOException("Rota inválida.");
                String token=cloud.sessionToken();if(token.isEmpty()&&(!recovery||!path.startsWith("/api/recovery/reset/")))throw new IOException("Entre na sua conta.");
                c=(HttpURLConnection)new URL("https://cantos.umaamigaarquiteta.cloud"+path).openConnection();
                c.setConnectTimeout(12000);c.setReadTimeout(path.contains("/admin/receipt")?65000:20000);c.setUseCaches(false);
                if(!token.isEmpty())c.setRequestProperty("Authorization","Bearer "+token);c.setRequestProperty("Accept","application/json");
                if(body!=null&&!body.isEmpty()){
                    byte[] bytes=body.getBytes(StandardCharsets.UTF_8);if(bytes.length>3*1024*1024)throw new IOException("Dados muito grandes.");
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
    @JavascriptInterface public boolean openBank(String bank){
        String pkg;
        if("nubank".equals(bank))pkg="com.nu.production";
        else if("picpay".equals(bank))pkg="com.picpay";
        else if("inter".equals(bank))pkg="br.com.intermedium";
        else if("bb".equals(bank))pkg="br.com.bb.android";
        else if("caixa".equals(bank))pkg="br.gov.caixa.superapp";
        else if("itau".equals(bank))pkg="com.itau";
        else if("bradesco".equals(bank))pkg="com.bradesco";
        else if("santander".equals(bank))pkg="com.santander.app";
        else return false;
        try{
            android.content.Intent intent=activity.getPackageManager().getLaunchIntentForPackage(pkg);
            if(intent==null)return false;
            activity.runOnUiThread(()->{try{activity.startActivity(intent);}catch(Exception ignored){}});
            return true;
        }catch(Exception e){return false;}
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
