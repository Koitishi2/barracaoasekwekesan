package br.com.mestreoga;

import android.app.Activity;
import android.content.Intent;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class CalendarFiles {
    private final MainActivity activity;
    private static String pending;
    CalendarFiles(MainActivity activity){this.activity=activity;}
    @JavascriptInterface public void exportJson(String json){
        if(json==null||json.length()>1000000)return;
        activity.runOnUiThread(()->{
            try{
                pending=json;
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");i.putExtra(Intent.EXTRA_TITLE,"agenda-barracao.json");
                activity.startActivityForResult(i,75);
            }catch(Exception e){pending=null;status(activity,false);}
        });
    }
    @JavascriptInterface public void keepScreenOn(boolean on){
        activity.runOnUiThread(()->{
            if(on)activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }
    static void finish(MainActivity a,int result,Intent data){
        boolean ok=false;
        try{
            if(result==Activity.RESULT_OK&&data!=null&&data.getData()!=null&&pending!=null){
                try(OutputStream out=a.getContentResolver().openOutputStream(data.getData())){
                    if(out!=null){out.write(pending.getBytes(StandardCharsets.UTF_8));ok=true;}
                }
            }
        }catch(Exception ignored){}finally{pending=null;status(a,ok);}
    }
    private static void status(MainActivity a,boolean ok){
        a.calendarExportResult(ok);
    }
}
