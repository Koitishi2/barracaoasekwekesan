package br.com.mestreoga;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.widget.Toast;

/** Handles the system installer result for an explicitly requested update. */
public final class InstallResultActivity extends Activity {
    @Override protected void onCreate(android.os.Bundle state){
        super.onCreate(state);
        Context context=this; Intent intent=getIntent();
        int status=intent.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
        if(status==PackageInstaller.STATUS_PENDING_USER_ACTION){
            Intent confirmation=intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if(confirmation!=null){
                try{context.startActivity(confirmation);finish();return;}
                catch(Exception ignored){}
            }
            Toast.makeText(context,"Não foi possível abrir a confirmação do Android.",Toast.LENGTH_LONG).show();
        }else if(status==PackageInstaller.STATUS_SUCCESS){
            Toast.makeText(context,"Atualização instalada.",Toast.LENGTH_LONG).show();
        }else{
            Toast.makeText(context,"A instalação não foi concluída. Tente novamente no aplicativo.",Toast.LENGTH_LONG).show();
        }
    }
}
