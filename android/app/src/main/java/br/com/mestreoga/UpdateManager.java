package br.com.mestreoga;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/** Downloads only a verified, same-signature release into private app storage. */
public final class UpdateManager {
    static final String RELEASE_API="https://api.github.com/repos/Koitishi2/barracaoasekwekesan/releases/latest";
    static final String DOWNLOAD_BASE="https://github.com/Koitishi2/barracaoasekwekesan/releases/download/";
    private final MainActivity activity;
    private final ExecutorService jobs=Executors.newSingleThreadExecutor();
    private final AtomicBoolean downloading=new AtomicBoolean(false);
    private volatile boolean closed;
    private volatile Release release;
    private volatile boolean ready;
    private static final class Release {
        final int code; final String name,url,sha;
        Release(int code,String name,String url,String sha){this.code=code;this.name=name;this.url=url;this.sha=sha;}
    }
    UpdateManager(MainActivity activity){this.activity=activity;}
    private HttpURLConnection connect(String address)throws IOException{
        HttpURLConnection c=(HttpURLConnection)new URL(address).openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(30000);
        c.setUseCaches(false);c.setRequestProperty("Cache-Control","no-cache");
        c.setRequestProperty("User-Agent","AseKweKesan-Android");return c;
    }
    private Release manifest()throws Exception{
        HttpURLConnection c=connect(RELEASE_API);
        try{
            if(c.getResponseCode()!=200)throw new IOException("Servidor indisponível.");
            ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[4096];int n;
            try(InputStream in=c.getInputStream()){while((n=in.read(b))!=-1){if(out.size()+n>16384)throw new IOException("Manifesto inválido.");out.write(b,0,n);}}
            JSONObject j=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
            String tag=j.getString("tag_name");
            if(j.optBoolean("draft")||j.optBoolean("prerelease")||!tag.matches("android-v0\\.0\\.[0-9]{1,6}"))
                throw new IOException("Release inválida.");
            String name=tag.substring("android-v".length());
            int code=Integer.parseInt(name.substring("0.0.".length()));
            String filename="ase-kwe-kesan-"+name+".apk",url=DOWNLOAD_BASE+tag+"/"+filename;
            org.json.JSONArray assets=j.getJSONArray("assets");
            for(int i=0;i<assets.length();i++){
                JSONObject a=assets.getJSONObject(i);
                String digest=a.optString("digest","").toLowerCase(java.util.Locale.ROOT);
                if(filename.equals(a.optString("name"))&&url.equals(a.optString("browser_download_url"))&&digest.matches("sha256:[a-f0-9]{64}"))
                    return new Release(code,name,url,digest.substring(7));
            }
            throw new IOException("APK ou checksum ausente na release.");
        }finally{c.disconnect();}
    }
    private HttpURLConnection openAsset(String address)throws Exception{
        for(int i=0;i<6;i++){
            URL u=new URL(address);
            String host=u.getHost().toLowerCase(java.util.Locale.ROOT);
            if(!"https".equals(u.getProtocol())||!(host.equals("github.com")||host.equals("release-assets.githubusercontent.com")||host.equals("objects.githubusercontent.com")))
                throw new IOException("Redirecionamento de download inválido.");
            HttpURLConnection c=connect(address);
            int status=c.getResponseCode();
            if(status==200)return c;
            String location=c.getHeaderField("Location");c.disconnect();
            if(status<300||status>=400||location==null)throw new IOException("Falha ao baixar a atualização.");
            address=new URL(u,location).toString();
        }
        throw new IOException("Redirecionamentos demais.");
    }
    @JavascriptInterface public void check(){
        if(closed||downloading.get())return;
        if(ready){event("ready","Atualização pronta para instalar.",100);return;}
        jobs.execute(()->{
            try{
                Release r=manifest();
                int current=activity.getPackageManager().getPackageInfo(activity.getPackageName(),0).versionCode;
                release=r;ready=false;
                event(r.code>current?"available":"current",r.code>current?"Atualização "+r.name+" disponível.":"O aplicativo está atualizado.");
            }catch(Exception e){event("error","Não foi possível consultar atualizações agora.");}
        });
    }
    private File directory()throws IOException{
        File dir=new File(activity.getCacheDir(),"updates");
        if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("Armazenamento indisponível.");
        return dir;
    }
    static File apkFile(MainActivity activity){return new File(new File(activity.getCacheDir(),"updates"),"app.apk");}
    @JavascriptInterface public void download(){
        Release r=release;
        if(closed||r==null){event("error","Verifique a atualização antes de baixar.");return;}
        if(!downloading.compareAndSet(false,true))return;
        ready=false;
        event("progress","Iniciando download…",0);
        jobs.execute(()->{
            File part=null;HttpURLConnection c=null;
            try{
                File dir=directory();part=new File(dir,"partial.apk");File target=apkFile(activity);
                c=openAsset(r.url);
                if(c.getResponseCode()!=200)throw new IOException("Falha ao baixar a atualização.");
                long length=c.getContentLengthLong(),received=0;
                if(length>268435456L)throw new IOException("Arquivo muito grande.");
                MessageDigest digest=MessageDigest.getInstance("SHA-256");int last=-1;long lastTime=0;
                try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(part)){
                    byte[] buf=new byte[65536];int n;
                    while((n=in.read(buf))!=-1){
                        if(closed)throw new IOException("Download interrompido.");
                        received+=n;if(received>268435456L)throw new IOException("Arquivo muito grande.");
                        out.write(buf,0,n);digest.update(buf,0,n);
                        int percent=length>0?(int)Math.min(99,received*100/length):-1;
                        long now=System.currentTimeMillis();
                        if(percent!=last&&now-lastTime>=100){event("progress","Baixando atualização…",percent);last=percent;lastTime=now;}
                    }
                }
                if(length>0&&received!=length)throw new IOException("Download incompleto.");
                if(!hex(digest.digest()).equals(r.sha))throw new IOException("A integridade do APK não foi confirmada.");
                verify(part,r);
                if(target.exists()&&!target.delete())throw new IOException("Não foi possível preparar o APK.");
                if(!part.renameTo(target))throw new IOException("Não foi possível preparar o APK.");
                ready=true;event("progress","Download concluído e verificado.",100);
                event("ready","Atualização pronta para instalar.",100);
            }catch(Exception e){
                if(part!=null)part.delete();
                event("downloadError",e.getMessage()==null?"Falha no download. Tente novamente.":e.getMessage());
            }finally{if(c!=null)c.disconnect();downloading.set(false);}
        });
    }
    private static String hex(byte[] bytes){
        StringBuilder s=new StringBuilder();for(byte b:bytes)s.append(String.format(java.util.Locale.ROOT,"%02x",b&255));return s.toString();
    }
    private static String[] signatures(PackageInfo info){
        Signature[] sig=Build.VERSION.SDK_INT>=28&&info.signingInfo!=null?info.signingInfo.getApkContentsSigners():info.signatures;
        if(sig==null)return new String[0];
        String[] out=new String[sig.length];for(int i=0;i<sig.length;i++)out[i]=sig[i].toCharsString();
        Arrays.sort(out);return out;
    }
    private void verify(File file,Release r)throws Exception{
        PackageManager pm=activity.getPackageManager();
        int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
        PackageInfo installed=pm.getPackageInfo(activity.getPackageName(),flags),apk=pm.getPackageArchiveInfo(file.getAbsolutePath(),flags);
        if(apk==null||!activity.getPackageName().equals(apk.packageName)||apk.versionCode!=r.code||
            apk.versionCode<=installed.versionCode||signatures(installed).length==0||
            !Arrays.equals(signatures(installed),signatures(apk)))throw new IOException("Assinatura ou versão do APK inválida.");
    }
    @JavascriptInterface public void install(){
        Release r=release;
        if(closed||!ready||r==null){event("downloadError","Baixe a atualização primeiro.");return;}
        jobs.execute(()->{
            try{
                File file=apkFile(activity);MessageDigest digest=MessageDigest.getInstance("SHA-256");
                try(InputStream in=new FileInputStream(file)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)digest.update(b,0,n);}
                if(!hex(digest.digest()).equals(r.sha))throw new IOException("APK alterado. Baixe novamente.");
                verify(file,r);
                activity.runOnUiThread(()->{
                    try{
                        if(!activity.getPackageManager().canRequestPackageInstalls()){
                            Intent settings=new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.getPackageName()));
                            activity.startActivity(settings);
                            event("ready","Autorize a instalação desta origem no Android e volte para instalar.",100);return;
                        }
                        Intent intent=new Intent(Intent.ACTION_VIEW);
                        intent.setDataAndType(Uri.parse("content://"+activity.getPackageName()+".updates/apk"),"application/vnd.android.package-archive");
                        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        activity.startActivity(intent);
                        event("ready","Confirme a instalação na janela do Android.",100);
                    }catch(Exception e){event("downloadError","Não foi possível abrir o instalador do Android.");}
                });
            }catch(Exception e){ready=false;event("downloadError","Não foi possível validar o APK. Baixe novamente.");}
        });
    }
    private void event(String type,String message){event(type,message,-2);}
    private void event(String type,String message,int percent){
        try{JSONObject j=new JSONObject();j.put("type",type);j.put("message",message);if(percent>=-1)j.put("percent",percent);activity.notifyUpdate(j.toString());}
        catch(Exception ignored){}
    }
    void close(){closed=true;jobs.shutdown();}
}
