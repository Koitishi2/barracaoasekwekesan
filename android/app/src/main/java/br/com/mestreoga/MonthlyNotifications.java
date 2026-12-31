package br.com.mestreoga;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;
import org.json.JSONArray;
import org.json.JSONObject;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.Set;

public final class MonthlyNotifications {
    static final String PREF="monthly_notifications";
    static final ZoneId ZONE=ZoneId.of("America/Sao_Paulo");
    private final MainActivity activity;
    MonthlyNotifications(MainActivity activity){this.activity=activity;}
    static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREF,Context.MODE_PRIVATE);}
    static boolean allowed(Context c){
        return Build.VERSION.SDK_INT<33 || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED;
    }
    @JavascriptInterface public void enable(){
        activity.runOnUiThread(()->{
            if(Build.VERSION.SDK_INT>=33&&!allowed(activity)){
                activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},89);
            }else{
                prefs(activity).edit().putBoolean("enabled",true).apply();restore(activity);
            }
        });
    }
    void permissionResult(boolean granted){
        prefs(activity).edit().putBoolean("enabled",granted).apply();
        if(granted)restore(activity);else cancelAlarms(activity);
        activity.notifyMonthlyPermission(granted);
    }
    @JavascriptInterface public void schedule(String raw){
        if(raw==null||raw.length()>4096)return;
        try{
            JSONArray plan=new JSONArray(raw);
            if(plan.length()>3)return;
            cancelAlarms(activity);
            prefs(activity).edit().putString("plan",plan.toString()).apply();
            restore(activity);
        }catch(Exception ignored){}
    }
    static PendingIntent intent(Context c,String month,int days){
        Intent i=new Intent(c,MonthlyReceiver.class).setAction("br.com.mestreoga.MONTHLY")
          .putExtra("month",month).putExtra("days",days);
        return PendingIntent.getBroadcast(c,(month+":"+days).hashCode(),i,
          PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static void cancelAlarms(Context c){
        AlarmManager alarm=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        try{
            JSONArray old=new JSONArray(prefs(c).getString("plan","[]"));
            for(int i=0;i<old.length();i++){
                String month=old.getJSONObject(i).optString("month");
                for(int d:new int[]{10,5,2,1})alarm.cancel(intent(c,month,d));
            }
        }catch(Exception ignored){}
    }
    static void cancelAll(Context c){
        cancelAlarms(c);prefs(c).edit().remove("plan").apply();
    }
    static void restore(Context c){
        if(!prefs(c).getBoolean("enabled",false)||!allowed(c))return;
        AlarmManager alarm=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        try{
            JSONArray plan=new JSONArray(prefs(c).getString("plan","[]"));
            long now=System.currentTimeMillis();
            for(int i=0;i<plan.length();i++){
                JSONObject item=plan.getJSONObject(i);
                String month=item.getString("month");
                if(!month.matches("\\d{4}-(0[1-9]|1[0-2])"))continue;
                LocalDate due=LocalDate.parse(item.getString("due"));
                if(!due.toString().startsWith(month+"-"))continue;
                for(int days:new int[]{10,5,2,1}){
                    long at=due.minusDays(days).atTime(9,0).atZone(ZONE).toInstant().toEpochMilli();
                    if(at>now)alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,intent(c,month,days));
                }
            }
        }catch(Exception ignored){}
    }
}
