package br.com.mestreoga;

import android.webkit.JavascriptInterface;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import java.util.HashMap;
import java.util.Set;

public final class SpeechReader {
    private final MainActivity activity;
    private TextToSpeech engine;
    private boolean ready=false,closed=false,failed=false;
    private String pending=null,utterance="";
    private long sequence=0;
    public SpeechReader(MainActivity activity) {
        this.activity=activity;
        engine=new TextToSpeech(activity,new TextToSpeech.OnInitListener(){
            public void onInit(final int status){activity.runOnUiThread(new Runnable(){public void run(){
                if(closed)return;
                ready=status==TextToSpeech.SUCCESS;failed=!ready;
                if(ready) {
                    engine.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                        public void onStart(String id){}
                        public void onDone(String id){if(id.equals(utterance))event("Narração concluída.");}
                        public void onError(String id){if(id.equals(utterance))event("Falha na narração.");}
                    });
                    if(pending!=null){String text=pending;pending=null;play(text);}
                } else {pending=null;event("Instale ou ative um serviço de síntese de voz no Android.");}
            }});}
        });
    }
    private void event(String message){activity.notifyReader(message);}
    private void play(String text){
        if(engine==null||closed)return;
        Set<Voice> voices=engine.getVoices();Voice selected=null;
        if(voices!=null)for(Voice v:voices) {
            if(!"pt".equals(v.getLocale().getLanguage())||v.isNetworkConnectionRequired()||
               (v.getFeatures()!=null&&v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)))continue;
            if(selected==null||"BR".equals(v.getLocale().getCountry()))selected=v;
            if("BR".equals(v.getLocale().getCountry()))break;
        }
        if(selected==null||engine.setVoice(selected)!=TextToSpeech.SUCCESS){
            event("Instale uma voz de português offline nas configurações de síntese de voz do Android.");return;
        }
        utterance="study-"+(++sequence);
        HashMap<String,String> params=new HashMap<String,String>();params.put(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID,utterance);
        int result=engine.speak(text,TextToSpeech.QUEUE_FLUSH,params);
        event(result==TextToSpeech.SUCCESS?"Narração em reprodução.":"Falha ao iniciar a narração.");
    }
    @JavascriptInterface public String read(final String text){
        if(text==null||text.trim().isEmpty()||text.length()>3000)return "Texto inválido.";
        activity.runOnUiThread(new Runnable(){public void run(){
            if(closed)return;
            if(failed){event("Instale ou ative um serviço de síntese de voz no Android.");return;}
            if(!ready){pending=text;event("Preparando voz de leitura…");}else play(text);
        }});return "";
    }
    @JavascriptInterface public void stop(){activity.runOnUiThread(new Runnable(){public void run(){pending=null;utterance="";if(engine!=null)engine.stop();}});}
    public void close(){closed=true;pending=null;if(engine!=null){engine.stop();engine.shutdown();engine=null;}}
}
