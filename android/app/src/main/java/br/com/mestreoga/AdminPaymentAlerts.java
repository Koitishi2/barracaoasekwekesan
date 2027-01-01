package br.com.mestreoga;

import android.Manifest;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;
import org.json.*;
import java.net.*;
import java.io.*;
import java.util.concurrent.*;

public final class AdminPaymentAlerts {
    private static final String PREF="admin_payment_alerts";
    private static final int JOB=9201;
    private static final java.util.concurrent.atomic.AtomicBoolean checking=new java.util.concurrent.atomic.AtomicBoolean();
    private final MainActivity activity;
    AdminPaymentAlerts(MainActivity activity){this.activity=activity;}
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREF,Context.MODE_PRIVATE);}
    private static boolean allowed(Context c){return Build.VERSION.SDK_INT<33||c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED;}
    @JavascriptInterface public void enable(){
        activity.runOnUiThread(()->{
            if(!allowed(activity)&&Build.VERSION.SDK_INT>=33)activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},91);
            else permissionResult(true);
        });
    }
    @JavascriptInterface public void disable(){disable(activity);}
    void permissionResult(boolean granted){
        prefs(activity).edit().putBoolean("enabled",granted).apply();
        if(granted){schedule(activity);start(activity);}else disable(activity);
    }
    static void schedule(Context c){
        JobScheduler jobs=(JobScheduler)c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        jobs.schedule(new JobInfo.Builder(JOB,new ComponentName(c,Job.class))
          .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(15*60*1000L).build());
    }
    static void disable(Context c){
        prefs(c).edit().clear().apply();
        ((JobScheduler)c.getSystemService(Context.JOB_SCHEDULER_SERVICE)).cancel(JOB);
        c.stopService(new Intent(c,Monitor.class));
    }
    static void start(Context c){
        if(!prefs(c).getBoolean("enabled",false)||!allowed(c))return;
        Intent service=new Intent(c,Monitor.class);
        try{
            if(Build.VERSION.SDK_INT>=26)c.startForegroundService(service);
            else c.startService(service);
        }catch(IllegalStateException ignored){}
    }
    static void stop(){}
    public static final class Monitor extends android.app.Service {
        private ScheduledExecutorService timer;
        @Override public void onCreate(){
            super.onCreate();
            NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
            if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("admin-monitor","Monitor de pagamentos",NotificationManager.IMPORTANCE_LOW));
            Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,"admin-monitor"):new Notification.Builder(this);
            Intent open=new Intent(this,MainActivity.class);
            PendingIntent tap=PendingIntent.getActivity(this,9202,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
            startForeground(9202,b.setSmallIcon(android.R.drawable.ic_dialog_info)
              .setContentTitle("Asé Kwe Kesan · pagamentos")
              .setContentText("Monitoramento de confirmações ativo")
              .setOngoing(true).setContentIntent(tap).build());
            timer=Executors.newSingleThreadScheduledExecutor();
            timer.scheduleWithFixedDelay(()->check(getApplicationContext()),0,15,TimeUnit.SECONDS);
        }
        @Override public int onStartCommand(Intent i,int flags,int id){return START_STICKY;}
        @Override public android.os.IBinder onBind(Intent i){return null;}
        @Override public void onDestroy(){if(timer!=null)timer.shutdownNow();super.onDestroy();}
    }
    private static void check(Context c){
        if(!prefs(c).getBoolean("enabled",false)||!allowed(c))return;
        String token=c.getSharedPreferences("cloud_sync",Context.MODE_PRIVATE).getString("token","");
        if(token.isEmpty()||!checking.compareAndSet(false,true))return;
        HttpURLConnection conn=null;
        try{
            conn=(HttpURLConnection)new URL("https://cantos.umaamigaarquiteta.cloud/api/contributions/admin/notifications").openConnection();
            conn.setConnectTimeout(5000);conn.setReadTimeout(7000);
            conn.setRequestProperty("Authorization","Bearer "+token);
            if(conn.getResponseCode()!=200)return;
            StringBuilder body=new StringBuilder();
            try(BufferedReader in=new BufferedReader(new InputStreamReader(conn.getInputStream(),"UTF-8"))){
                String line;while((line=in.readLine())!=null)body.append(line);
            }
            JSONArray items=new JSONObject(body.toString()).getJSONArray("notifications");
            JSONArray seen=new JSONArray(prefs(c).getString("seen","[]"));
            java.util.HashSet<String> known=new java.util.HashSet<>();
            for(int i=0;i<seen.length();i++)known.add(seen.optString(i));
            NotificationManager manager=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
            if(Build.VERSION.SDK_INT>=26)manager.createNotificationChannel(new NotificationChannel("admin-payments","ConfirmaÃ§Ãµes de pagamento",NotificationManager.IMPORTANCE_HIGH));
            JSONArray updated=new JSONArray();
            for(int i=0;i<items.length();i++){
                JSONObject item=items.getJSONObject(i);String id=item.getString("id");updated.put(id);
                if(known.contains(id))continue;
                Intent open=new Intent(c,MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent tap=PendingIntent.getActivity(c,id.hashCode(),open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,"admin-payments"):new Notification.Builder(c);
                Notification n=builder.setSmallIcon(android.R.drawable.ic_dialog_info)
                  .setContentTitle("Pagamento aguardando aprovaÃ§Ã£o")
                  .setContentText(item.optString("name")+" Â· "+item.optString("month"))
                  .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(tap).setAutoCancel(true).build();
                manager.notify(id.hashCode(),n);
            }
            prefs(c).edit().putString("seen",updated.toString()).apply();
        }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();checking.set(false);}
    }
    public static final class Job extends JobService {
        @Override public boolean onStartJob(JobParameters p){
            new Thread(()->{check(getApplicationContext());jobFinished(p,false);}).start();return true;
        }
        @Override public boolean onStopJob(JobParameters p){return true;}
    }
}
