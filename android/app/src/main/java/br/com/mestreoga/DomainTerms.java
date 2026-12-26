package br.com.mestreoga;

import org.json.JSONArray;
import org.json.JSONObject;
import java.text.Normalizer;
import java.util.Locale;

/** Reviewable Candomblé spelling suggestions. Original recognizer output is retained. */
final class DomainTerms {
    static String key(String s) {
        return Normalizer.normalize(s.toLowerCase(Locale.ROOT),Normalizer.Form.NFD)
            .replaceAll("\\p{M}+","").replaceAll("[^a-z]","");
    }
    static String suggest(String word) {
        switch(key(word)) {
            case "exu": return "Exu";
            case "pombagira": return "Pombagira";
            case "orixa": return "Orixá";
            case "vodum": return "Vodum";
            case "ogum": return "Ogum";
            case "oxala": return "Oxalá";
            case "xango": return "Xangô";
            case "iemanja": return "Iemanjá";
            case "oxum": return "Oxum";
            case "iansa": return "Iansã";
            case "nana": return "Nanã";
            case "omolu": return "Omolu";
            case "obaluae": return "Obaluaiê";
            case "legba": return "Legba";
            case "aizan": return "Aizan";
            case "dan": return "Dan";
            case "sogbo": return "Sogbô";
            case "hevioso": return "Hevioso";
            case "azonsu": return "Azonsu";
            case "sakpata": return "Sakpatá";
            case "mawu": return "Mawu";
            case "lissa": return "Lissá";
            case "loko": return "Loko";
            case "ague": return "Agué";
            case "agbe": return "Agbê";
            case "tobossi": return "Tobossi";
            case "vodunsi": return "Vodunsi";
            case "dote": return "Doté";
            case "done": return "Doné";
            case "hunto": return "Huntó";
            case "sato": return "Sató";
            case "bravum": return "Bravum";
            case "adarrum": return "Adarrum";
            case "zandro": return "Zandró";
            case "dorozan": return "Dorozan";
            case "xire": return "Xirê";
            case "ase": return "Asé";
            case "ekedi": return "Ekédi";
            case "oga": return "Ogã";
            case "bmessem": return "Bessém";

            default: return word;
        }
    }
    static int correct(JSONArray rows) throws Exception {
        int changes=0;
        for(int i=0;i<rows.length();i++) {
            JSONObject row=rows.getJSONObject(i);JSONArray words=row.optJSONArray("words");
            if(words==null)continue;
            boolean ritualContext=false;
            for(int j=0;j<words.length();j++) {
                String token=key(words.getJSONObject(j).optString("word",""));
                if(token.equals("exu")||token.equals("pombagira")||token.equals("terreiro")||token.equals("ogum")||token.equals("jurema")||token.equals("atabaque")||token.equals("trancaruas")||token.equals("tatacaveira")||token.equals("pretovelho")){ritualContext=true;break;}
            }
            StringBuilder text=new StringBuilder();
            for(int j=0;j<words.length();j++) {
                JSONObject w=words.getJSONObject(j);String original=w.getString("word"),suggestion=suggest(original);
                // Vosk/Gemini can hear the common homophone “show” in a chant where the
                // intended entity is Exu. Keep this contextual and retain the raw token.
                if(key(original).equals("show")&&(ritualContext||words.length()==1))suggestion="Exu";
                if(!original.equals(suggestion)){w.put("originalWord",original);w.put("word",suggestion);changes++;}
                if(text.length()>0)text.append(' ');text.append(suggestion);
            }
            row.put("text",text.toString());
        }
        return changes;
    }
}
