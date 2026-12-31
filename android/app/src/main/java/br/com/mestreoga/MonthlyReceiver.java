package br.com.mestreoga;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public final class MonthlyReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent){
        Context c=context.getApplicationContext();
        if(Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())){MonthlyNotifications.restore(c);return;}
        if(!"br.com.mestreoga.MONTHLY".equals(intent.getAction())||
          !MonthlyNotifications.allowed(c)||!MonthlyNotifications.prefs(c).getBoolean("enabled",false))return;
        String month=intent.getStringExtra("month");int threshold=intent.getIntExtra("days",0);
        if(month==null||!month.matches("\\d{4}-(0[1-9]|1[0-2])")||
          !(threshold==10||threshold==5||threshold==2||threshold==1))return;
        PendingResult pending=goAsync();
        new Thread(()->{
            HttpURLConnection conn=null;
            try{
                String token=c.getSharedPreferences("cloud_sync",Context.MODE_PRIVATE).getString("token","");
                if(token.isEmpty())return;
                conn=(HttpURLConnection)new URL("https://cantos.umaamigaarquiteta.cloud/api/contributions/me?month="+month).openConnection();
                conn.setConnectTimeout(5000);conn.setReadTimeout(5000);conn.setRequestProperty("Authorization","Bearer "+token);
                if(conn.getResponseCode()!=200)return;
                StringBuilder body=new StringBuilder();
                try(BufferedReader in=new BufferedReader(new InputStreamReader(conn.getInputStream(),"UTF-8"))){
                    String line;while((line=in.readLine())!=null)body.append(line);
                }
                JSONObject data=new JSONObject(body.toString()),deadline=data.getJSONObject("deadline");
                if("paid".equals(data.getJSONObject("payment").optString("status"))||!"auto".equals(deadline.optString("mode")))return;
                int days=(int)ChronoUnit.DAYS.between(LocalDate.now(MonthlyNotifications.ZONE),LocalDate.parse(deadline.getString("due")));
                if(days!=threshold)return;
                NotificationManager manager=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
                if(Build.VERSION.SDK_INT>=26)manager.createNotificationChannel(new NotificationChannel("monthly","Lembretes de mensalidade",NotificationManager.IMPORTANCE_DEFAULT));
                Intent open=new Intent(c,MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent tap=PendingIntent.getActivity(c,0,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                Notification n=new Notification.Builder(c,"monthly").setSmallIcon(android.R.drawable.ic_dialog_info)
                  .setContentTitle("Mensalidade · Asé Kwe Kesan").setContentText("Vencimento em "+days+" dia(s).")
                  .setContentIntent(tap).setAutoCancel(true).build();
                manager.notify((month+":"+threshold).hashCode(),n);
            }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();pending.finish();}
        }).start();
    }
}
