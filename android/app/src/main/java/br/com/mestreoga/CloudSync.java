package br.com.mestreoga;

import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.net.ConnectException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class CloudSync {
    private static final String BASE="https://cantos.umaamigaarquiteta.cloud";
    private final MainActivity activity; private final LocalRecordings recordings;
    private final SharedPreferences prefs; private final ExecutorService jobs=Executors.newSingleThreadExecutor();
    private final ExecutorService authJobs=Executors.newSingleThreadExecutor();
    private volatile boolean closed=false;
    private int retryAttempt=0;
    CloudSync(MainActivity a,LocalRecordings r){activity=a;recordings=r;prefs=a.getSharedPreferences("cloud_sync",Context.MODE_PRIVATE);}
    @JavascriptInterface public boolean configured(){return !prefs.getString("token","").isEmpty();}
    @JavascriptInterface public String accountName(){return prefs.getString("account_name","");}
    @JavascriptInterface public void logout(){AdminPaymentAlerts.disable(activity);MonthlyNotifications.cancelAll(activity);prefs.edit().remove("token").remove("account_name").remove("verified_at").apply();event("loggedOut","Sessão encerrada neste aparelho.");}
    @JavascriptInterface public void authenticate(final String login,final String password,final String name,final boolean register){
        if(closed)return;
        authJobs.execute(()->{
            HttpURLConnection c=null;
            try{
                JSONObject body=new JSONObject();
                body.put("login",login==null?"":login.trim().toLowerCase(java.util.Locale.ROOT));
                body.put("password",password==null?"":password);
                if(register)body.put("name",name==null?"":name.trim());
                c=(HttpURLConnection)new URL(BASE+(register?"/api/register":"/api/login")).openConnection();
                c.setRequestMethod("POST");c.setConnectTimeout(20000);c.setReadTimeout(30000);
                c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json; charset=utf-8");
                try(OutputStream out=c.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}
                int status=c.getResponseCode();
                InputStream in=status>=400?c.getErrorStream():c.getInputStream();
                JSONObject response=new JSONObject(in==null?"{}":read(in));
                if(status!=200&&status!=201){
                    String message=status==401?"Usuário ou senha incorretos. Use o nome de usuário cadastrado.":
                        status==429?"Muitas tentativas. Aguarde alguns minutos e tente novamente.":
                        status>=500?"Servidor temporariamente indisponível. Tente novamente.":
                        response.optString("error","Não foi possível entrar.");
                    event("error",message);return;
                }
                String token=response.getString("token"),accountName=response.optString("name",login==null?"":login.trim());
                prefs.edit().putString("token",token).putString("account_name",accountName).putLong("verified_at",System.currentTimeMillis()).apply();
                activity.reportVersion();event("authenticated","Logado com sucesso como "+accountName+".");sync();
            }catch(SocketTimeoutException e){event("error","O servidor demorou a responder. Verifique a conexão e tente novamente.");}
            catch(IOException e){event("error","Sem conexão segura com o servidor. Verifique a internet e tente novamente.");}
            catch(Exception e){event("error","Resposta inválida do servidor. Tente novamente mais tarde.");}
            finally{if(c!=null)c.disconnect();}
        });
    }
    @JavascriptInterface public void validateSession(){
        if(closed)return;
        authJobs.execute(()->{
            String token=prefs.getString("token","");
            if(token.isEmpty()){event("sessionRequired","Entre para continuar.");return;}
            HttpURLConnection c=null;
            try{
                c=open("/api/me",token,"GET");int status=c.getResponseCode();
                if(!token.equals(prefs.getString("token","")))return;
                if(status==401){prefs.edit().remove("token").remove("account_name").apply();event("sessionRequired","Sessão expirada.");}
                else if(status==200){JSONObject profile=new JSONObject(read(c.getInputStream()));prefs.edit().putString("account_name",profile.optString("name","Conta")).putLong("verified_at",System.currentTimeMillis()).apply();event("sessionValid","Sessão validada.");}
                else event("sessionUnavailable","Servidor indisponível.");
            }catch(Exception e){
                long age=System.currentTimeMillis()-prefs.getLong("verified_at",0);
                if(token.equals(prefs.getString("token",""))&&age>=0&&age<7L*86400000L)event("sessionOffline","Sessão local em modo offline.");
                else event("sessionUnavailable","Falha de conexão.");
            }
            finally{if(c!=null)c.disconnect();}
        });
    }
    @JavascriptInterface public void sync(){if(closed)return;jobs.execute(new Runnable(){public void run(){doSync();}});}
    @JavascriptInterface public void browse(){if(closed)return;jobs.execute(new Runnable(){public void run(){try{HttpURLConnection c=open("/api/catalog","", "GET");if(c.getResponseCode()!=200)throw new IOException("Catálogo temporariamente indisponível.");JSONObject data=new JSONObject(read(c.getInputStream()));JSONObject e=new JSONObject();e.put("type","catalog");e.put("songs",data.optJSONArray("songs")==null?new JSONArray():data.getJSONArray("songs"));activity.notifyCloud(e.toString());}catch(Exception ex){event("error",ex.getMessage()==null?"Não foi possível carregar os cantos publicados.":ex.getMessage());}}});}
    @JavascriptInterface public boolean offlineCheck(String id){
        if(id==null||!id.matches("[a-f0-9]{32}"))return false;
        File f=recordings.audioFile(id);
        if(f==null||!f.isFile()||f.length()<44)return false;
        try(DataInputStream in=new DataInputStream(new FileInputStream(f))){
            byte[] h=new byte[12];in.readFully(h);
            return h[0]=='R'&&h[1]=='I'&&h[2]=='F'&&h[3]=='F'&&h[8]=='W'&&h[9]=='A'&&h[10]=='V'&&h[11]=='E';
        }catch(IOException e){return false;}
    }
    @JavascriptInterface public String streamUrl(String id){if(id==null||!id.matches("[a-f0-9]{32}"))return "";return BASE+"/api/songs/"+id+"/audio?format=aac";}
    @JavascriptInterface public void details(final String id){if(closed||id==null||!id.matches("[a-f0-9]{32}"))return;jobs.execute(new Runnable(){public void run(){try{HttpURLConnection c=open("/api/songs/"+id,"","GET");if(c.getResponseCode()!=200)throw new IOException("Letra indisponível.");JSONObject data=new JSONObject(read(c.getInputStream()));JSONObject event=new JSONObject();event.put("type","songDetails");event.put("songId",id);event.put("song",data);activity.notifyCloud(event.toString());}catch(Exception e){event("error","Não foi possível carregar os versos deste canto.");}}});}
    private void doSync(){
        String token=prefs.getString("token","");
        try {
            event("progress","Conferindo os cantos públicos…");String owner="";if(!token.isEmpty()){HttpURLConnection me=open("/api/me",token,"GET");int ms=me.getResponseCode();if(ms==401){prefs.edit().remove("token").remove("account_name").apply();token="";event("loggedOut","Sessão expirada. Entre novamente.");}else if(ms!=200)throw new IOException("Não foi possível validar a conta.");else{JSONObject profile=new JSONObject(read(me.getInputStream()));owner=profile.optString("id");String name=profile.optString("name","");if(!name.isEmpty()){prefs.edit().putString("account_name",name).apply();event("account","Logado com sucesso · "+name);}}}HttpURLConnection c=open("/api/catalog",token,"GET");int status=c.getResponseCode();if(status!=200)throw new IOException("Servidor respondeu "+status+".");
            JSONObject catalog=new JSONObject(read(c.getInputStream()));JSONArray songs=catalog.getJSONArray("songs");Map<String,JSONObject> remote=new HashMap<>();for(int i=0;i<songs.length();i++){JSONObject x=songs.getJSONObject(i);remote.put(x.getString("id"),x);}
            JSONArray local=new JSONArray(recordings.list());int uploaded=0;
            if(!token.isEmpty())for(int i=0;i<local.length();i++){JSONObject x=local.getJSONObject(i);if(!x.optBoolean("published")||x.optString("syncState").equals("synced"))continue;String id=x.optString("id");JSONObject r=remote.get(id);if(r==null){upload(x,token,null);uploaded++;}else if(owner.equals(r.optString("owner"))){if(x.has("serverRevision")&&x.optInt("serverRevision")!=r.optInt("revision"))throw new IOException("Este canto mudou no servidor em outro aparelho. Baixe a versão mais recente antes de editar.");upload(x,token,r);uploaded++;}else if(!x.optString("syncState").equals("synced")){throw new IOException("Este canto já existe no servidor com outro responsável. Nenhum dado foi sobrescrito.");}}
            int downloaded=0;
            for(String id:remote.keySet()){JSONObject l=new JSONObject(recordings.get(id));JSONObject r=remote.get(id);File localAudio=recordings.audioFile(id);boolean audioValid=localAudio!=null&&localAudio.isFile()&&sha(localAudio).equals(r.optString("sha256"));if(l.optString("syncState").equals("synced")&&l.optString("serverSha").equals(r.optString("sha256"))&&audioValid){
                if(l.optInt("serverRevision")!=r.optInt("revision")||l.optString("text").isEmpty()){
                    HttpURLConnection mc=open("/api/songs/"+id,token,"GET");if(mc.getResponseCode()!=200)throw new IOException("Falha ao atualizar a letra.");
                    recordings.refreshSyncedMetadata(new JSONObject(read(mc.getInputStream())));
                }continue;
            }if(l.optBoolean("published")&&l.optString("syncState").equals("local")){throw new IOException("Há edição local pendente para um canto sincronizado. Confira antes de enviar novamente.");}download(r,token);downloaded++;}
            retryAttempt=0;String message=downloaded==0&&uploaded==0?"Cantos do servidor conferidos. Os áudios já estão salvos e prontos para ouvir sem internet.":"Sincronização concluída. "+downloaded+" áudios baixados e conferidos, "+uploaded+" enviados.";event("done",message);
        }catch(Exception e){String message=e.getMessage()==null?"Falha na sincronização.":e.getMessage();boolean retryable=e instanceof SocketTimeoutException||e instanceof UnknownHostException||e instanceof ConnectException||message.matches("(?s).*HTTP 5[0-9][0-9].*")||message.matches("(?s).*respondeu 5[0-9][0-9].*");if(retryable&&retryAttempt<2&&!closed){retryAttempt++;event("retry","Falha temporária. Nova tentativa automática "+(retryAttempt+1)+" de 3…");try{Thread.sleep(retryAttempt*1200L);}catch(InterruptedException interrupted){Thread.currentThread().interrupt();}if(!closed){doSync();return;}}retryAttempt=0;event("error",message);}
    }
    private void upload(JSONObject x,String token,JSONObject existing)throws Exception{
        String id=x.getString("id");JSONObject meta=new JSONObject();meta.put("title",x.optString("title"));meta.put("singer",x.optString("singer"));meta.put("category",x.optString("category"));meta.put("duration",x.optDouble("duration"));meta.put("rows",x.optJSONArray("rows")==null?new JSONArray():x.getJSONArray("rows"));meta.put("text",x.optString("text"));
        byte[] m=meta.toString().getBytes(StandardCharsets.UTF_8);File audio=recordings.audioFile(id);if(audio==null||!audio.isFile())throw new IOException("Áudio local ausente para "+meta.optString("title"));long len=audio.length();if(len>64L*1024*1024)throw new IOException("O áudio excede 64 MiB.");
        HttpURLConnection c=open("/api/songs/"+id,token,"PUT");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/octet-stream");c.setRequestProperty(existing==null?"If-None-Match":"If-Match",existing==null?"*":existing.optString("revision"));c.setFixedLengthStreamingMode(4L+m.length+len);
        try(DataOutputStream out=new DataOutputStream(c.getOutputStream());FileInputStream in=new FileInputStream(audio)){out.writeInt(m.length);out.write(m);byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);}
        int s=c.getResponseCode();if(s!=200&&s!=201)throw new IOException("Não foi possível enviar "+meta.optString("title")+" (HTTP "+s+").");recordings.markSynced(id,new JSONObject(read(c.getInputStream())));
    }
    private void download(JSONObject r,String token)throws Exception{
        String id=r.getString("id");event("progress","Preparando "+r.optString("title")+"…");HttpURLConnection mc=open("/api/songs/"+id,token,"GET");if(mc.getResponseCode()!=200)throw new IOException("Falha ao ler dados do canto "+r.optString("title"));JSONObject meta=new JSONObject(read(mc.getInputStream()));File part=new File(activity.getCacheDir(),"cloud-"+id+".part");long offset=part.isFile()?part.length():0;HttpURLConnection ac=open("/api/songs/"+id+"/audio",token,"GET");if(offset>0)ac.setRequestProperty("Range","bytes="+offset+"-");int status=ac.getResponseCode();boolean append=status==206&&offset>0;if(status!=200&&status!=206)throw new IOException("Falha ao baixar áudio de "+r.optString("title"));if(!append&&part.exists()){part.delete();offset=0;}long total=append?offset+ac.getContentLengthLong():ac.getContentLengthLong();if(total<=0)total=Long.parseLong(r.optString("audioSize","0"));try(InputStream in=ac.getInputStream();FileOutputStream out=new FileOutputStream(part,append)){byte[] b=new byte[65536];int n;long done=offset,lastNotice=0;while((n=in.read(b))!=-1){out.write(b,0,n);done+=n;if(done-lastNotice>=256*1024||done==total){progress(r.optString("title"),done,total);lastNotice=done;}}}if(total>0&&part.length()!=total)throw new IOException("Download interrompido. O trecho parcial foi guardado para continuar depois.");if(!sha(part).equals(r.optString("sha256"))){part.delete();throw new IOException("A validação do áudio falhou. O arquivo parcial foi removido.");}recordings.importSynced(meta,part);part.delete();
    }
    private void progress(String title,long done,long total){try{JSONObject o=new JSONObject();o.put("type","progress");o.put("message","Baixando "+title+"…");o.put("bytesDone",done);o.put("bytesTotal",total);o.put("percent",total>0?Math.min(100,(int)(done*100/total)):-1);activity.notifyCloud(o.toString());}catch(Exception ignored){}}
    @JavascriptInterface public void suggest(final String id,final String text){if(closed||id==null||!id.matches("[a-f0-9]{32}")||text==null)return;jobs.execute(new Runnable(){public void run(){try{byte[] body=new JSONObject().put("body",text.trim()).toString().getBytes(StandardCharsets.UTF_8);HttpURLConnection c=open("/api/songs/"+id+"/suggestions","","POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json; charset=utf-8");c.setFixedLengthStreamingMode(body.length);try(OutputStream out=c.getOutputStream()){out.write(body);}int code=c.getResponseCode();String response=read(code>=400?c.getErrorStream():c.getInputStream());if(code!=201)throw new IOException(new JSONObject(response).optString("error","Não foi possível enviar a sugestão."));event("suggestionSent","Sugestão enviada para a revisão da casa.");}catch(Exception e){event("error",e.getMessage()==null?"Não foi possível enviar a sugestão.":e.getMessage());}}});}
    private static String sha(File f)throws Exception{MessageDigest d=MessageDigest.getInstance("SHA-256");try(InputStream in=new FileInputStream(f)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)d.update(b,0,n);}StringBuilder s=new StringBuilder();for(byte b:d.digest())s.append(String.format("%02x",b));return s.toString();}
    private HttpURLConnection open(String path,String token,String method)throws Exception{HttpURLConnection c=(HttpURLConnection)new URL(BASE+path).openConnection();c.setRequestMethod(method);c.setConnectTimeout(20000);c.setReadTimeout(120000);if(token!=null&&!token.isEmpty())c.setRequestProperty("Authorization","Bearer "+token);c.setRequestProperty("Accept","application/json");return c;}
    private static String read(InputStream in)throws Exception{ByteArrayOutputStream o=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)o.write(b,0,n);return new String(o.toByteArray(),StandardCharsets.UTF_8);}
    private void event(String type,String message){try{JSONObject o=new JSONObject();o.put("type",type);o.put("message",message);activity.notifyCloud(o.toString());}catch(Exception ignored){}}
    String sessionToken(){return prefs.getString("token","");}
    void close(){closed=true;authJobs.shutdown();jobs.shutdown();}
}
