package br.com.mestreoga;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.content.pm.*;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.*;

public final class UpdateManager {
    private final MainActivity activity;
    private final ExecutorService jobs=Executors.newSingleThreadExecutor();
    private volatile String downloadUrl="",sha="";
    private volatile int offeredCode;
    private volatile boolean closed;
    private volatile File ready;
    private final java.util.concurrent.atomic.AtomicBoolean downloading=new java.util.concurrent.atomic.AtomicBoolean();
    UpdateManager(MainActivity activity){this.activity=activity;}
    private void event(String type,String message){event(type,message,-1);}
    private void event(String type,String message,int percent){
        try{JSONObject j=new JSONObject();j.put("type",type);j.put("message",message);if(percent>=0)j.put("percent",percent);activity.notifyUpdate(j.toString());}catch(Exception ignored){}
    }
    @JavascriptInterface public String installedVersion(){return BuildConfig.VERSION_NAME;}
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
                String name=j.getString("versionName"),hash=j.getString("sha256");
                if(!name.matches("0\\.0\\.[0-9]{1,6}")||!hash.matches("[a-f0-9]{64}"))throw new IOException();
                int code=Integer.parseInt(name.substring(4));
                String url="https://cantos.umaamigaarquiteta.cloud/updates/ase-kwe-kesan-"+name+".apk";
                if(code!=j.getInt("versionCode")||!url.equals(j.getString("apkUrl")))throw new IOException();
                offeredCode=code;sha=hash;downloadUrl=code>BuildConfig.VERSION_CODE?url:"";
                event(downloadUrl.isEmpty()?"current":"available",downloadUrl.isEmpty()?"O aplicativo está atualizado.":"Atualização "+name+" disponível.");
            }catch(Exception e){downloadUrl="";event("error","Não foi possível consultar atualizações agora.");}
            finally{if(c!=null)c.disconnect();}
        });
    }
    private File directory() throws IOException{
        File dir=new File(activity.getCacheDir(),"updates");
        if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("directory");
        return dir;
    }
    private static String hex(byte[] bytes){StringBuilder s=new StringBuilder();for(byte b:bytes)s.append(String.format(java.util.Locale.ROOT,"%02x",b&255));return s.toString();}
    private void verify(File file,String expected,int code)throws Exception{
        MessageDigest digest=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new FileInputStream(file)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)digest.update(b,0,n);}
        if(!hex(digest.digest()).equals(expected))throw new IOException("checksum");
        PackageManager pm=activity.getPackageManager();
        int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
        PackageInfo archive=pm.getPackageArchiveInfo(file.getAbsolutePath(),flags);
        PackageInfo current=pm.getPackageInfo(activity.getPackageName(),flags);
        if(archive==null||!activity.getPackageName().equals(archive.packageName))throw new IOException("package");
        long version=Build.VERSION.SDK_INT>=28?archive.getLongVersionCode():archive.versionCode;
        Signature[] incoming=Build.VERSION.SDK_INT>=28&&archive.signingInfo!=null?archive.signingInfo.getApkContentsSigners():archive.signatures;
        Signature[] installed=Build.VERSION.SDK_INT>=28&&current.signingInfo!=null?current.signingInfo.getApkContentsSigners():current.signatures;
        if(version!=code||incoming==null||installed==null||!Arrays.equals(incoming,installed))throw new IOException("signature");
    }
    @JavascriptInterface public void download(){
        final String url=downloadUrl,hash=sha;final int code=offeredCode;
        if(closed||url.isEmpty()||code<=BuildConfig.VERSION_CODE||!downloading.compareAndSet(false,true))return;
        jobs.execute(()->{
            HttpURLConnection c=null;File part=null;ready=null;
            try{
                File dir=directory();part=new File(dir,"download.apk");File apk=new File(dir,"app.apk");
                c=(HttpURLConnection)new URL(url).openConnection();c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(15000);c.setReadTimeout(30000);c.setUseCaches(false);
                if(c.getResponseCode()!=200)throw new IOException("http");
                long total=c.getContentLengthLong(),count=0;int previous=-1;
                event("progress","Baixando atualização dentro do aplicativo.",0);
                try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(part)){
                    byte[] b=new byte[65536];int n;
                    while((n=in.read(b))!=-1){count+=n;if(count>250L*1024*1024)throw new IOException("size");out.write(b,0,n);
                        int percent=total>0?(int)Math.min(99,count*100/total):0;
                        if(percent!=previous){previous=percent;event("progress","Baixando atualização…",percent);}
                    }
                }
                if(total>0&&count!=total)throw new IOException("incomplete");
                verify(part,hash,code);
                if(apk.exists()&&!apk.delete())throw new IOException("old file");
                if(!part.renameTo(apk))throw new IOException("rename");
                ready=apk;event("ready","Download verificado. Confirme a instalação no Android.",100);
            }catch(Exception e){if(part!=null)part.delete();event("downloadError","Não foi possível baixar ou verificar a atualização. Tente novamente.");}
            finally{if(c!=null)c.disconnect();downloading.set(false);}
        });
    }
    @JavascriptInterface public void install(){
        if(ready==null||!ready.isFile())return;
        activity.runOnUiThread(()->{
            try{
                if(Build.VERSION.SDK_INT>=26&&!activity.getPackageManager().canRequestPackageInstalls()){
                    activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.getPackageName())));
                    event("ready","Permita a instalação para este aplicativo nas configurações e volte para tocar em Instalar atualização.",100);return;
                }
                Uri uri=Uri.parse("content://"+activity.getPackageName()+".updates/apk");
                Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(intent);
            }catch(Exception e){event("downloadError","Não foi possível abrir o instalador do Android.");}
        });
    }
    void close(){closed=true;jobs.shutdown();}
}
