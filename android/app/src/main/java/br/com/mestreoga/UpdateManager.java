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

    @JavascriptInterface public void check() {
        if (closed) return;
        jobs.execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(MANIFEST).openConnection();
                connection.setConnectTimeout(12000);
                connection.setReadTimeout(20000);
                if (connection.getResponseCode() != 200) throw new IOException("Não foi possível consultar atualizações.");
                JSONObject manifest = new JSONObject(read(connection.getInputStream()));
                int latestCode = manifest.getInt("versionCode");
                String candidate = manifest.getString("apkUrl");
                if (!candidate.startsWith(RELEASE_PREFIX) || !candidate.endsWith(".apk"))
                    throw new IOException("Endereço de atualização inválido.");
                apkUrl = candidate;
                int currentCode = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
                if (latestCode > currentCode) event("available", "Atualização " + manifest.optString("versionName") + " disponível.");
                else event("current", "O aplicativo está atualizado.");
            } catch (Exception error) {
                event("error", error.getMessage() == null ? "Falha ao verificar atualização." : error.getMessage());
            } finally {
                if (connection != null) connection.disconnect();
            }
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
