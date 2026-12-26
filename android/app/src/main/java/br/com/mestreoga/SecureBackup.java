package br.com.mestreoga;

import android.net.Uri;
import android.webkit.JavascriptInterface;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;
import javax.crypto.Cipher;
import javax.crypto.CipherInputStream;
import javax.crypto.CipherOutputStream;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

/** Password-encrypted local backup. The password is never persisted. */
public final class SecureBackup {
    private static final int ITERATIONS=210000;
    private final MainActivity activity;private final LocalRecordings recordings;private final ExecutorService jobs=Executors.newSingleThreadExecutor();
    private volatile String restorePassword="";private volatile boolean closed=false;
    SecureBackup(MainActivity a,LocalRecordings r){activity=a;recordings=r;}
    @JavascriptInterface public void exportBackup(final String password){if(closed)return;if(password==null||password.length()<10){event("error","Use uma senha de backup com pelo menos 10 caracteres.");return;}jobs.execute(()->{File out=null;try{out=new File(activity.getCacheDir(),"ase-kwe-kesan-backup.akbackup");writeEncrypted(out,password);activity.createBackupDocument(out);}catch(Exception e){event("error",e.getMessage()==null?"Não foi possível criar o backup.":e.getMessage());}});}
    @JavascriptInterface public void chooseRestore(final String password){if(closed)return;if(password==null||password.length()<10){event("error","Informe a senha usada ao criar o backup.");return;}restorePassword=password;activity.chooseBackupDocument();}
    void cancelRestore(){restorePassword="";}
    void restore(Uri uri){final String password=restorePassword;restorePassword="";if(uri==null||password.isEmpty())return;jobs.execute(()->{File stage=null;try{stage=new File(activity.getCacheDir(),"backup-restore-"+System.currentTimeMillis());if(!stage.mkdir())throw new IOException("Não foi possível preparar a restauração.");readEncrypted(uri,password,stage);File[] metas=stage.listFiles((dir,name)->name.matches("[a-f0-9]{32}\\.json"));int restored=0;if(metas!=null)for(File metaFile:metas){String id=metaFile.getName().substring(0,32);File audio=new File(stage,id+".wav");if(!audio.isFile())continue;JSONObject meta=new JSONObject(readText(metaFile));recordings.importBackup(meta,audio);restored++;}event("done",restored+" gravação(ões) restaurada(s) neste aparelho.");}catch(Exception e){event("error","Não foi possível abrir o backup. Confira a senha e o arquivo.");}finally{if(stage!=null)deleteTree(stage);}});}
    private void writeEncrypted(File target,String password)throws Exception{
        byte[] salt=new byte[16],iv=new byte[12];SecureRandom random=new SecureRandom();random.nextBytes(salt);random.nextBytes(iv);Cipher cipher=cipher(Cipher.ENCRYPT_MODE,password,salt,iv);
        try(DataOutputStream header=new DataOutputStream(new FileOutputStream(target))){header.write(new byte[]{'A','K','B','K',1});header.write(salt);header.write(iv);header.flush();
            try(CipherOutputStream encrypted=new CipherOutputStream(new BufferedOutputStream(new FileOutputStream(target,true)),cipher);ZipOutputStream zip=new ZipOutputStream(encrypted)){
                JSONArray items=new JSONArray(recordings.list());for(int i=0;i<items.length();i++){JSONObject meta=items.getJSONObject(i);String id=meta.optString("id");if(!id.matches("[a-f0-9]{32}"))continue;File audio=recordings.audioFile(id);if(audio==null||!audio.isFile())continue;ZipEntry entry=new ZipEntry(id+".json");zip.putNextEntry(entry);zip.write(meta.toString().getBytes("UTF-8"));zip.closeEntry();entry=new ZipEntry(id+".wav");zip.putNextEntry(entry);try(FileInputStream in=new FileInputStream(audio)){copy(in,zip);}zip.closeEntry();}
            }
        }
        event("exportReady","Backup criptografado pronto. Escolha onde salvar o arquivo.");
    }
    private void readEncrypted(Uri uri,String password,File stage)throws Exception{
        try(InputStream raw=activity.getContentResolver().openInputStream(uri);DataInputStream in=new DataInputStream(new BufferedInputStream(raw))){byte[] magic=new byte[5];in.readFully(magic);if(magic[0]!='A'||magic[1]!='K'||magic[2]!='B'||magic[3]!='K'||magic[4]!=1)throw new IOException("Formato inválido.");byte[] salt=new byte[16],iv=new byte[12];in.readFully(salt);in.readFully(iv);CipherInputStream decrypted=new CipherInputStream(in,cipher(Cipher.DECRYPT_MODE,password,salt,iv));try(ZipInputStream zip=new ZipInputStream(decrypted)){ZipEntry entry;long total=0;byte[] buffer=new byte[32768];while((entry=zip.getNextEntry())!=null){String name=entry.getName();if(!name.matches("[a-f0-9]{32}\\.(json|wav)"))throw new IOException("Entrada inválida.");File file=new File(stage,name);try(FileOutputStream out=new FileOutputStream(file)){int n;while((n=zip.read(buffer))!=-1){total+=n;if(total>512L*1024*1024)throw new IOException("Backup excede o limite.");out.write(buffer,0,n);}}zip.closeEntry();}}}
    }
    private static Cipher cipher(int mode,String password,byte[] salt,byte[] iv)throws Exception{PBEKeySpec spec=new PBEKeySpec(password.toCharArray(),salt,ITERATIONS,256);byte[] key=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();spec.clearPassword();Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(mode,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,iv));Arrays.fill(key,(byte)0);return cipher;}
    private static void copy(InputStream in,OutputStream out)throws IOException{byte[] b=new byte[32768];int n;while((n=in.read(b))!=-1)out.write(b,0,n);}
    private static String readText(File f)throws Exception{ByteArrayOutputStream o=new ByteArrayOutputStream();try(FileInputStream in=new FileInputStream(f)){copy(in,o);}return o.toString("UTF-8");}
    private static void deleteTree(File f){File[] children=f.listFiles();if(children!=null)for(File c:children)deleteTree(c);f.delete();}
    private void event(String type,String message){activity.notifyBackup("{\"type\":\""+type+"\",\"message\":"+JSONObject.quote(message)+"}");}
    void close(){closed=true;jobs.shutdownNow();restorePassword="";}
}
