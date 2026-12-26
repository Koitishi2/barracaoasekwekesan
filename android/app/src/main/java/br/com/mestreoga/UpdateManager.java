package br.com.mestreoga;

import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Checks release metadata and hands downloads to the user's browser. */
public final class UpdateManager {
    static final String MANIFEST = "https://cantos.umaamigaarquiteta.cloud/updates/latest.json";
    private static final String RELEASE_PREFIX = "https://cantos.umaamigaarquiteta.cloud/updates/";
    private final MainActivity activity;
    private final ExecutorService jobs = Executors.newSingleThreadExecutor();
    private volatile String apkUrl = "";
    private volatile boolean closed = false;

    UpdateManager(MainActivity activity) { this.activity = activity; }

    private static final String GITHUB = "https://api.github.com/repos/Koitishi2/barracaoasekwekesan/releases/latest";
    private static final String GITHUB_DOWNLOAD = "https://github.com/Koitishi2/barracaoasekwekesan/releases/download/";
    private static final class Release {
        final int code; final String name,url;
        Release(int code,String name,String url){this.code=code;this.name=name;this.url=url;}
    }
    private JSONObject fetch(String address)throws Exception {
        HttpURLConnection c=(HttpURLConnection)new URL(address).openConnection();
        try {
            c.setConnectTimeout(8000);c.setReadTimeout(12000);c.setUseCaches(false);
            c.setRequestProperty("Cache-Control","no-cache");
            c.setRequestProperty("User-Agent","AseKweKesan-Android");
            c.setRequestProperty("Accept","application/json");
            if(c.getResponseCode()!=200)throw new IOException("Servidor indisponível.");
            return new JSONObject(read(c.getInputStream()));
        }finally{c.disconnect();}
    }
    private Release githubRelease()throws Exception {
        JSONObject data=fetch(GITHUB);
        String tag=data.getString("tag_name");
        java.util.regex.Matcher m=java.util.regex.Pattern.compile("android-v(\\d+)\\.(\\d+)\\.(\\d+)").matcher(tag);
        if(!m.matches()||data.optBoolean("draft")||data.optBoolean("prerelease"))throw new IOException("Versão inválida.");
        int major=Integer.parseInt(m.group(1)),minor=Integer.parseInt(m.group(2)),patch=Integer.parseInt(m.group(3));
        int code=major*1000000+minor*1000+patch;
        String name=tag.substring("android-v".length()),file="ase-kwe-kesan-"+name+".apk";
        String expected=GITHUB_DOWNLOAD+tag+"/"+file;
        org.json.JSONArray assets=data.getJSONArray("assets");
        for(int i=0;i<assets.length();i++){
            JSONObject a=assets.getJSONObject(i);
            if(file.equals(a.optString("name"))&&expected.equals(a.optString("browser_download_url")))
                return new Release(code,name,expected);
        }
        throw new IOException("APK da versão não encontrado.");
    }
    private Release serverRelease()throws Exception {
        JSONObject data=fetch(MANIFEST);
        String url=data.getString("apkUrl");
        if(!url.startsWith(RELEASE_PREFIX)||!url.endsWith(".apk"))throw new IOException("Endereço inválido.");
        return new Release(data.getInt("versionCode"),data.optString("versionName"),url);
    }
    private volatile long checkedAt;
    private volatile String cachedType="",cachedMessage="";
    @JavascriptInterface public void check() {
        if(closed)return;
        jobs.execute(()->{
            if(System.currentTimeMillis()-checkedAt<300000&&!cachedType.isEmpty()){
                event(cachedType,cachedMessage);return;
            }
            Release best=null;
            try{best=githubRelease();}catch(Exception ignored){}
            try{Release server=serverRelease();if(best==null||server.code>best.code)best=server;}catch(Exception ignored){}
            if(best==null){event("error","Não foi possível consultar atualizações agora.");return;}
            apkUrl=best.url;
            try {
                int current=activity.getPackageManager().getPackageInfo(activity.getPackageName(),0).versionCode;
                cachedType=best.code>current?"available":"current";
                cachedMessage=best.code>current?"Atualização "+best.name+" disponível.":"O aplicativo está atualizado.";
                checkedAt=System.currentTimeMillis();event(cachedType,cachedMessage);
            }catch(Exception e){event("error","Não foi possível verificar a versão instalada.");}
        });
    }

    @JavascriptInterface public void download() {
        final String url = apkUrl;
        if (closed || url.isEmpty()) { event("error", "Verifique se há uma atualização antes de baixar."); return; }
        activity.runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                activity.startActivity(intent);
                event("opened", "A página de download foi aberta no navegador. O Android e o Play Protect analisarão o APK antes da instalação.");
            } catch (Exception error) {
                event("error", "Não foi possível abrir o download no navegador.");
            }
        });
    }

    private static String read(InputStream input) throws Exception {
        try (InputStream in = input; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192]; int count;
            while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private void event(String type, String message) {
        try {
            JSONObject value = new JSONObject(); value.put("type", type); value.put("message", message);
            activity.notifyUpdate(value.toString());
        } catch (Exception ignored) { }
    }

    void close() { closed = true; jobs.shutdown(); }
}
