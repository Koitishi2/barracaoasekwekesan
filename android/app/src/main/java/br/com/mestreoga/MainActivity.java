package br.com.mestreoga;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.graphics.Color;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.content.pm.PackageManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebSettings;
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;

public class MainActivity extends Activity {
    private WebView web;
    private PlaybackCache playbackCache;
    private LocalRecordings recordings;
    private SpeechReader reader;
    private CloudSync cloud;
    private VersionReporter versions;
    public void reportVersion(){if(versions!=null)versions.ping();}
    private ContributionsBridge contributions;
    private MonthlyNotifications monthlyNotifications;
    private AdminPaymentAlerts adminPaymentAlerts;
    private UpdateManager updater;
    private SecureBackup backup;
    private java.io.File pendingBackupFile;
    private ValueCallback<Uri[]> fileCallback;
    private android.webkit.PermissionRequest audioRequest;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        getWindow().setStatusBarColor(Color.rgb(38, 5, 12));
        getWindow().setNavigationBarColor(Color.rgb(38, 5, 12));
        playbackCache = new PlaybackCache(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(5, 25, 15));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(false);
        recordings = new LocalRecordings(this);
        web.addJavascriptInterface(recordings, "Recordings");
        cloud=new CloudSync(this,recordings);versions=new VersionReporter(this,cloud);web.addJavascriptInterface(cloud,"CloudSync");
        contributions=new ContributionsBridge(this,cloud);web.addJavascriptInterface(contributions,"ContributionsBridge");
        adminPaymentAlerts=new AdminPaymentAlerts(this);web.addJavascriptInterface(adminPaymentAlerts,"AdminPaymentAlerts");
        monthlyNotifications=new MonthlyNotifications(this);web.addJavascriptInterface(monthlyNotifications,"MonthlyNotifications");
        backup=new SecureBackup(this,recordings);web.addJavascriptInterface(backup,"Backup");
        updater=new UpdateManager(this);web.addJavascriptInterface(updater,"Updater");
        reader=new SpeechReader(this);web.addJavascriptInterface(reader,"Reader");
        web.addJavascriptInterface(new Links(), "Links");
        web.addJavascriptInterface(new CalendarFiles(this), "CalendarFiles");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(android.webkit.PermissionRequest request) {
                runOnUiThread(()->{
                    String origin=request.getOrigin().toString();
                    boolean audioOnly=java.util.Arrays.asList(request.getResources()).contains(android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE);
                    if(!audioOnly||!(origin.startsWith("file://")||origin.equals("https://cantos.umaamigaarquiteta.cloud"))){request.deny();return;}
                    if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED){
                        request.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE});return;
                    }
                    if(audioRequest!=null)audioRequest.deny();
                    audioRequest=request;requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},85);
                });
            }
            @Override public void onPermissionRequestCanceled(android.webkit.PermissionRequest request) {
                if(audioRequest==request)audioRequest=null;
            }
            @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage message) {
                android.util.Log.d("AppWebView", message.message()+" @"+message.sourceId()+":"+message.lineNumber());
                return true;
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    pick.addCategory(Intent.CATEGORY_OPENABLE);
                    pick.setType("*/*");
                    startActivityForResult(pick, 71);
                    return true;
                } catch (Exception e) {
                    fileCallback.onReceiveValue(null);
                    fileCallback = null;
                    return false;
                }
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (BuildConfig.APPLICATION_ID.endsWith(".designpreview") &&
                    "file:///android_asset/index.html".equals(url)) {
                    view.evaluateJavascript("var p=document.createElement('link');p.rel='stylesheet';p.href='design-preview.css';document.head.appendChild(p);document.body.classList.add('design-preview');", null);
                }
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse cached=playbackCache.response(request);
                if(cached!=null)return cached;
                WebResourceResponse local=recordings.audioResponse(request);
                if(local!=null)return local;
                Uri uri=request.getUrl();
                String scheme=uri.getScheme();
                if ("https".equals(scheme) && "cantos.umaamigaarquiteta.cloud".equals(uri.getHost())
                    && uri.getPath()!=null && uri.getPath().matches("/api/songs/[a-f0-9]{32}/audio")
                    && (uri.getQuery()==null || "format=aac".equals(uri.getQuery())))
                    return super.shouldInterceptRequest(view,request);
                if("http".equals(scheme)||"https".equals(scheme))
                    return new WebResourceResponse("text/plain","UTF-8",new java.io.ByteArrayInputStream(new byte[0]));
                return super.shouldInterceptRequest(view,request);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                return !"file".equals(uri.getScheme()) || uri.getPath() == null || !uri.getPath().startsWith("/android_asset/");
            }
        });
        setContentView(web);
        web.loadUrl(BuildConfig.APPLICATION_ID.endsWith(".playerqa") ? "file:///android_asset/player-test.html" : BuildConfig.APPLICATION_ID.endsWith(".officialpreview") ? "file:///android_asset/layout-review.html" : BuildConfig.APPLICATION_ID.endsWith(".designpreview") ? "file:///android_asset/design-demo.html" : "file:///android_asset/index.html");
        updater.check();
    }
    public void notifyReader(String message) {
        org.json.JSONObject data=new org.json.JSONObject();
        try{data.put("message",message);}catch(Exception ignored){}
        final String json=data.toString();
        runOnUiThread(new Runnable(){public void run(){if(web!=null)web.evaluateJavascript("window.readerEvent && window.readerEvent("+json+")",null);}});
    }
    public void contributionResult(int id,int status,String result) {
        runOnUiThread(()->{if(web!=null)web.evaluateJavascript("window.contributionResponse && window.contributionResponse("+id+","+status+","+org.json.JSONObject.quote(result)+")",null);});
    }
    public void notifyCloud(final String json) {
        runOnUiThread(new Runnable(){public void run(){if(web!=null)web.evaluateJavascript("window.cloudEvent && window.cloudEvent("+json+")",null);}});
    }
    public void notifyUpdate(final String json) {
        runOnUiThread(new Runnable(){public void run(){if(web!=null)web.evaluateJavascript("window.updateEvent && window.updateEvent("+json+")",null);}});
    }
    public void notifyBackup(final String json) { runOnUiThread(new Runnable(){public void run(){if(web!=null)web.evaluateJavascript("window.backupEvent && window.backupEvent("+json+")",null);}}); }
    public void createBackupDocument(final java.io.File file) { runOnUiThread(new Runnable(){public void run(){try{pendingBackupFile=file;Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("application/octet-stream");intent.putExtra(Intent.EXTRA_TITLE,"ase-kwe-kesan-backup.akbackup");startActivityForResult(intent,73);}catch(Exception e){notifyBackup("{\"type\":\"error\",\"message\":\"Não foi possível abrir o seletor de arquivos.\"}");}}}); }
    public void chooseBackupDocument() { runOnUiThread(new Runnable(){public void run(){try{Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("application/octet-stream");startActivityForResult(intent,74);}catch(Exception e){notifyBackup("{\"type\":\"error\",\"message\":\"Não foi possível abrir o seletor de arquivos.\"}");}}}); }
    public void notifyRecordings(final String json) {
        runOnUiThread(new Runnable(){public void run(){
            if(web!=null)web.evaluateJavascript("window.recordingEvent && window.recordingEvent("+json+")",null);
        }});
    }
    void notifyMonthlyPermission(boolean granted){
        runOnUiThread(()->{if(web!=null)web.evaluateJavascript("window.refreshMonthlyNotifications?.()",null);});
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==85&&audioRequest!=null){
            android.webkit.PermissionRequest request=audioRequest;audioRequest=null;
            if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)
                request.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else request.deny();
        }
        if(code==91&&adminPaymentAlerts!=null)adminPaymentAlerts.permissionResult(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED);
        if(code==89&&monthlyNotifications!=null)monthlyNotifications.permissionResult(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED);
        if(code==83&&recordings!=null)recordings.permissionResult(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED);
        if(code==84&&recordings!=null)recordings.levelPermissionResult(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED);
    }
    public void pickAudio() {
        try {
            Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT);
            pick.addCategory(Intent.CATEGORY_OPENABLE);
            pick.setType("*/*");
            startActivityForResult(pick,72);
        } catch(Exception e) { eventPickerError(); }
    }
    private void eventPickerError() {
        if(recordings!=null)recordings.pickerError();
    }
    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if(requestCode==75){CalendarFiles.finish(this,resultCode,data);return;}
        if(requestCode==72&&resultCode==RESULT_OK&&data!=null&&data.getData()!=null&&recordings!=null) {
            recordings.importAudio(data.getData());
        }
        if(requestCode==73){if(resultCode==RESULT_OK&&data!=null&&data.getData()!=null&&pendingBackupFile!=null){try(java.io.InputStream in=new java.io.FileInputStream(pendingBackupFile);java.io.OutputStream out=getContentResolver().openOutputStream(data.getData())){if(out==null)throw new java.io.IOException("Não foi possível gravar o arquivo.");byte[] b=new byte[32768];int n;while((n=in.read(b))!=-1)out.write(b,0,n);out.flush();notifyBackup("{\"type\":\"done\",\"message\":\"Backup criptografado salvo com sucesso.\"}");}catch(Exception e){notifyBackup("{\"type\":\"error\",\"message\":\"Não foi possível salvar o backup.\"}");}}if(pendingBackupFile!=null)pendingBackupFile.delete();pendingBackupFile=null;}
        if(requestCode==74&&backup!=null){if(resultCode==RESULT_OK&&data!=null&&data.getData()!=null)backup.restore(data.getData());else backup.cancelRestore();}
        if (requestCode == 71 && fileCallback != null) {
            Uri[] result = resultCode == RESULT_OK && data != null && data.getData() != null
                ? new Uri[] { data.getData() } : null;
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }
    public class Links {
        @JavascriptInterface public void open(String value) {
            if (value == null) return;
            final Uri uri = Uri.parse(value);
            String host = uri.getHost();
            if (!"https".equals(uri.getScheme()) || host == null ||
                !(host.equals("www.youtube.com") || host.equals("www.nacoesdocandomble.com.br") ||
                  host.equals("commons.wikimedia.org") || host.equals("www.paimaneco.org.br") || host.equals("centropaijoaodeangola.com.br") || host.equals("repositorio.ufba.br") ||
                  host.equals("www.scielo.br") || host.equals("museu.sjp.pr.gov.br") ||
                  host.equals("pesquisaescolar.fundaj.gov.br") || host.equals("www.ancestralidades.org.br"))) return;
            runOnUiThread(new Runnable() {
                public void run() {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) {}
                }
            });
        }
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.handleBack ? window.handleBack() : false", new android.webkit.ValueCallback<String>() {
            public void onReceiveValue(String result) {
                if (!"true".equals(result)) MainActivity.super.onBackPressed();
            }
        });
    }
    public void calendarExportResult(boolean ok) {
        if(web!=null)web.evaluateJavascript("window.calendarExportStatus && window.calendarExportStatus("+ok+")",null);
    }
    @Override protected void onPause() {
        if(versions!=null)versions.pause();
        AdminPaymentAlerts.stop();
        getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if(recordings!=null&&recordings.isRecording())recordings.stop();
        boolean requestingMicrophone=audioRequest!=null||(recordings!=null&&recordings.isMicrophonePermissionPending());
        if(recordings!=null&&!requestingMicrophone)recordings.stopLevelMonitor();
        if(reader!=null)reader.stop();
        if (web != null&&!requestingMicrophone) web.evaluateJavascript("window.pauseForBackground && window.pauseForBackground()", null);
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if(versions!=null)versions.resume();
        AdminPaymentAlerts.start(this);
        if(web!=null)web.evaluateJavascript("window.openPaymentReview && window.openPaymentReview()",null);
        if (web != null) web.evaluateJavascript("window.resumeFromBackground && window.resumeFromBackground()", null);
    }
    @Override protected void onNewIntent(android.content.Intent intent){
        super.onNewIntent(intent);setIntent(intent);
        if(web!=null)web.evaluateJavascript("window.openPaymentReview && window.openPaymentReview()",null);
    }
    @Override protected void onDestroy() {
        if(contributions!=null)contributions.close();
        if(versions!=null)versions.close();
        if(cloud!=null)cloud.close();
        if(updater!=null)updater.close();
        if(backup!=null)backup.close();
        if(recordings!=null)recordings.close();
        if(reader!=null)reader.close();
        if (web != null) { web.removeJavascriptInterface("Reader"); web.removeJavascriptInterface("Links"); web.removeJavascriptInterface("Recordings"); web.removeJavascriptInterface("CloudSync"); web.removeJavascriptInterface("Updater"); web.removeJavascriptInterface("Backup"); web.destroy(); }
        super.onDestroy();
    }
}
