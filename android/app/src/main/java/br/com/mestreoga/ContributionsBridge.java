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
            int status=0;String result="{\"error\":\"Falha na conexÃ£o.\"}";
            HttpURLConnection c=null;
            try{
                boolean versions=path!=null&&path.matches("/api/versions/(usage|notice)");
                boolean learning=path!=null&&path.matches("/api/learning/(home|profile|admin|start|complete|record|playlist|playlists|listen/start|listen/tick|preceitos|preceitos/start|preceitos/complete)(\\?[a-zA-Z0-9=&%-]*)?");
                boolean recovery=path!=null&&path.matches("/api/recovery/((link|reset)/(start|finish)|admin-reset|change|status|test-sms)");
                if(!versions&&!recovery&&!learning&&(path==null||!path.matches("/api/contributions/(me|report|intent|pix|reminders/read|admin/(list|user|payment|pix|deadline|remove|receipt|history|import|person-deadline))(\\?[a-zA-Z0-9=&%-]*)?")))throw new IOException("Rota invÃ¡lida.");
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
    @JavascriptInterface public String openReceipt(String mime,String encoded){
        String ext="application/pdf".equals(mime)?"pdf":"image/png".equals(mime)?"png":"image/jpeg".equals(mime)?"jpg":null;
        if(ext==null||encoded==null||encoded.length()>2796204)return "Comprovante invÃ¡lido.";
        try{
            byte[] bytes=android.util.Base64.decode(encoded,android.util.Base64.DEFAULT);
            if(bytes.length==0||bytes.length>2097152)return "Comprovante invÃ¡lido.";
            java.io.File dir=new java.io.File(activity.getCacheDir(),"receipts");
            if(!dir.isDirectory()&&!dir.mkdirs())return "NÃ£o foi possÃ­vel preparar o comprovante.";
            java.io.File file=new java.io.File(dir,"receipt."+ext);
            try(java.io.FileOutputStream out=new java.io.FileOutputStream(file)){out.write(bytes);}
            activity.runOnUiThread(()->{
                try{
                    android.content.Intent intent=new android.content.Intent(activity,ReceiptViewerActivity.class);
                    intent.putExtra("extension",ext);activity.startActivity(intent);
                }catch(Exception e){android.widget.Toast.makeText(activity,"Não foi possível abrir o comprovante.",android.widget.Toast.LENGTH_LONG).show();}
            });
            return "";
        }catch(Exception e){return "NÃ£o foi possÃ­vel abrir o comprovante.";}
    }
    static String bankPackage(String bank){
        if("nubank".equals(bank))return "com.nu.production";
        if("picpay".equals(bank))return "com.picpay";
        if("inter".equals(bank))return "br.com.intermedium";
        if("bb".equals(bank))return "br.com.bb.android";
        if("caixa".equals(bank))return "br.gov.caixa.superapp";
        if("itau".equals(bank))return "com.itau";
        if("bradesco".equals(bank))return "com.bradesco";
        if("santander".equals(bank))return "com.santander.app";
        return null;
    }
    // The WebView calls this on its bridge thread. Copy and launch together on the UI thread.
    @JavascriptInterface public String copyAndOpenBank(String bank,String value){
        if(value==null||value.length()>1000||!value.matches("[0-9]{11}"))return "invalid";
        String pkg=bankPackage(bank);
        java.util.concurrent.FutureTask<String> task=new java.util.concurrent.FutureTask<>(()->{
            try{
                ClipboardManager cm=(ClipboardManager)activity.getSystemService(Context.CLIPBOARD_SERVICE);
                if(cm==null)return "copy_failed";
                cm.setPrimaryClip(ClipData.newPlainText("Pix",value));
            }catch(Exception e){return "copy_failed";}
            if(pkg==null)return "copied";
            try{
                android.content.Intent intent=activity.getPackageManager().getLaunchIntentForPackage(pkg);
                if(intent==null)return "missing";
                activity.startActivity(intent);
                return "opened";
            }catch(Exception e){return "launch_failed";}
        });
        try{
            if(android.os.Looper.myLooper()==android.os.Looper.getMainLooper())task.run();
            else activity.runOnUiThread(task);
            return task.get(5,java.util.concurrent.TimeUnit.SECONDS);
        }catch(Exception e){task.cancel(false);return "launch_failed";}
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
