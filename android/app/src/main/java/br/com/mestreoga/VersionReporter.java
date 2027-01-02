package br.com.mestreoga;

import android.app.AlertDialog;
import android.os.Handler;
import android.os.Looper;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Reports authenticated foreground activity using a random, installation-local ID. */
final class VersionReporter {
    private final MainActivity activity;
    private final CloudSync cloud;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private volatile boolean active,closed;
    private String installation;
    private final Runnable tick=new Runnable(){public void run(){if(active){ping();handler.postDelayed(this,15*60*1000L);}}};
    VersionReporter(MainActivity a,CloudSync c){activity=a;cloud=c;}
    void resume(){active=true;handler.removeCallbacks(tick);handler.post(tick);}
    void pause(){active=false;handler.removeCallbacks(tick);}
    void close(){pause();closed=true;worker.shutdownNow();}
    private String installationId() throws IOException {
        if(installation!=null)return installation;
        File f=new File(activity.getNoBackupFilesDir(),"installation-id");
        if(f.isFile()){
            try(BufferedReader r=new BufferedReader(new FileReader(f))){
                String s=r.readLine();
                if(s!=null&&UUID.fromString(s).version()==4){installation=s;return s;}
            }catch(IllegalArgumentException ignored){}
        }
        String s=UUID.randomUUID().toString();
        try(FileOutputStream out=new FileOutputStream(f)){out.write(s.getBytes(StandardCharsets.UTF_8));}
        installation=s;return s;
    }
    void ping(){
        if(closed||!active)return;
        String token=cloud.sessionToken();if(token.isEmpty())return;
        worker.execute(()->{
            HttpURLConnection c=null;
            try{
                JSONObject body=new JSONObject();
                body.put("installationId",installationId());body.put("versionCode",BuildConfig.VERSION_CODE);
                body.put("versionName",BuildConfig.VERSION_NAME);
                c=(HttpURLConnection)new URL("https://cantos.umaamigaarquiteta.cloud/api/versions/heartbeat").openConnection();
                c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(15000);
                c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Authorization","Bearer "+token);
                c.setRequestProperty("Content-Type","application/json; charset=utf-8");
                byte[] bytes=body.toString().getBytes(StandardCharsets.UTF_8);c.setFixedLengthStreamingMode(bytes.length);
                try(OutputStream out=c.getOutputStream()){out.write(bytes);}
                if(c.getResponseCode()!=200)return;
                StringBuilder response=new StringBuilder();
                try(BufferedReader in=new BufferedReader(new InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){
                    String line;while((line=in.readLine())!=null)response.append(line);
                }
                JSONObject notice=new JSONObject(response.toString()).optJSONObject("notice");
                if(notice!=null)activity.runOnUiThread(()->showNotice(notice,token));
            }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
        });
    }
    private void showNotice(JSONObject notice,String token){
        if(!active||closed||!token.equals(cloud.sessionToken())||activity.isFinishing())return;
        String id=notice.optString("notice_id");if(id.isEmpty())return;
        android.content.SharedPreferences prefs=activity.getSharedPreferences("version_notice",0);
        if(id.equals(prefs.getString("seen","")))return;
        prefs.edit().putString("seen",id).apply();
        new AlertDialog.Builder(activity).setTitle("Atualização disponível")
            .setMessage("A administração recomenda atualizar para a versão "+notice.optString("version_name")+".")
            .setPositiveButton("Entendi",null).show();
    }
}
