import hashlib, io, json, os, shutil, struct, subprocess, sys, tempfile, threading, unittest, urllib.error, urllib.request, wave
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from unittest.mock import patch

def audio():
    b=io.BytesIO()
    with wave.open(b,"wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000)
        w.writeframes(b"\x00\x00"*16000)
    return b.getvalue()

class SyncTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        cls.root=Path(cls.tmp.name)
        server.initialize(cls.root)
        cls.admin="a"*40
        server.bootstrap(cls.root,cls.admin,"admin","senha-admin-de-teste-123")
        cls.http=server.Server(("127.0.0.1",0),cls.root)
        cls.thread=threading.Thread(target=cls.http.serve_forever,daemon=True);cls.thread.start()
        cls.url="http://127.0.0.1:"+str(cls.http.server_port)
    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown();cls.http.server_close();cls.thread.join();cls.tmp.cleanup()
    def call(self,path,method="GET",token=None,data=None,headers=None):
        h=dict(headers or {})
        if token:h["Authorization"]="Bearer "+token
        req=urllib.request.Request(self.url+path,data=data,headers=h,method=method)
        try:r=urllib.request.urlopen(req,timeout=10)
        except urllib.error.HTTPError as e:r=e
        with r:return r.status,r.headers,r.read()
    def member(self,name):
        code,_,body=self.call("/api/users","POST",self.admin,json.dumps({"name":name,"role":"member"}).encode())
        self.assertEqual(code,201)
        return json.loads(body)
    def put(self,id,token,condition,blob=None):
        meta={"title":"Canto de teste","singer":"Cantor","category":"Exu",
              "rows":[{"start":0,"end":1,"text":"Exu","words":[{"start":0,"end":1,"word":"Exu"}]}]}
        b=json.dumps(meta).encode()
        return self.call("/api/songs/"+id,"PUT",token,struct.pack(">I",len(b))+b+(audio() if blob is None else blob),condition)
    @unittest.skipUnless(shutil.which("ffmpeg"),"ffmpeg indisponível")
    def test_sync_lifecycle(self):
        self.assertEqual(self.call("/api/catalog")[0],200)
        m=self.member("Pessoa A");other=self.member("Pessoa B")
        self.assertEqual(self.call("/api/users",token=m["token"])[0],403)
        id="1"*32
        code,_,body=self.put(id,m["token"],{"If-None-Match":"*"});self.assertEqual(code,200)
        self.assertEqual(json.loads(body)["revision"],1)
        code,h,body=self.call("/api/catalog");self.assertEqual(code,200)
        etag=h["ETag"];self.assertIn(id,[x["id"] for x in json.loads(body)["songs"]])
        self.assertEqual(self.call("/api/catalog",headers={"If-None-Match":etag})[0],304)
        code,_,body=self.call("/api/songs/"+id+"/audio")
        self.assertEqual(code,200)
        meta=json.loads(self.call("/api/songs/"+id)[2])
        self.assertEqual(hashlib.sha256(body).hexdigest(),meta["sha256"])
        code,h,compact=self.call("/api/songs/"+id+"/audio?format=aac")
        self.assertEqual(code,200);self.assertEqual(h["Content-Type"],"audio/mp4")
        self.assertEqual(hashlib.sha256(compact).hexdigest(),meta["streamSha256"])
        self.assertEqual(self.put(id,other["token"],{"If-Match":"1"})[0],403)
        self.assertEqual(self.put(id,m["token"],{"If-Match":"0"})[0],403)
        self.assertEqual(self.put(id,m["token"],{"If-Match":"1"})[0],403)
        self.assertEqual(self.put(id,self.admin,{"If-Match":"0"})[0],409)
        self.assertEqual(self.put(id,self.admin,{"If-Match":"1"})[0],200)
        self.assertEqual(json.loads(self.call("/api/songs/"+id,token=m["token"])[2])["revision"],2)
        self.assertEqual(self.call("/api/songs/"+id,"DELETE",other["token"],headers={"If-Match":"2"})[0],403)
        self.assertEqual(self.call("/api/songs/"+id,"DELETE",m["token"],headers={"If-Match":"2"})[0],403)
        self.assertEqual(self.call("/api/songs/"+id,"DELETE",self.admin,headers={"If-Match":"1"})[0],409)
        self.assertEqual(self.call("/api/songs/"+id,"DELETE",self.admin,headers={"If-Match":"2"})[0],200)
        self.assertEqual(self.call("/api/songs/"+id,token=m["token"])[0],404)
        self.assertEqual(self.call("/api/users/"+m["id"],"DELETE",self.admin)[0],200)
        self.assertEqual(self.call("/api/catalog")[0],200)
    @unittest.skipUnless(shutil.which("ffmpeg"),"ffmpeg indisponível")
    def test_compressed_upload(self):
        with tempfile.TemporaryDirectory() as tmp:
            src=Path(tmp)/"source.wav";out=Path(tmp)/"source.mp3"
            src.write_bytes(audio())
            subprocess.run(["ffmpeg","-v","error","-y","-i",str(src),str(out)],check=True)
            code,_,body=self.put("3"*32,self.admin,{"If-None-Match":"*"},out.read_bytes())
            self.assertEqual(code,200)
            self.assertEqual(len(json.loads(body)["sha256"]),64)
    def test_invalid_audio_and_static(self):
        self.assertEqual(self.put("2"*32,self.admin,{"If-None-Match":"*"},b"not audio")[0],400)
        self.assertEqual(self.call("/api/me")[0],401)
        code,_,home=self.call("/gestao/");self.assertEqual(code,200)
        root_code,_,root=self.call("/")
        self.assertEqual(root_code,200)
        self.assertEqual(root,home)
        self.assertIn(b"/mobile/",root)
        self.assertIn(b'id="appDownload"',home);self.assertIn(b'id="downloadApp"',home)
        self.assertIn(b'Consultando a vers\xc3\xa3o do APK',home)
        code,_,appjs=self.call("/app.js");self.assertEqual(code,200)
        self.assertIn(b"api.github.com/repos/Koitishi2/barracaoasekwekesan/releases/latest",appjs)
        self.assertIn(b"browser_download_url",appjs)
        # Distribution artifacts are deliberately excluded from Git.
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);updates=root/"updates";updates.mkdir()
            (updates/"latest.json").write_text(json.dumps({"versionCode":41}),encoding="utf-8")
            (updates/"ase-kwe-kesan-0.0.18.apk").write_bytes(b"fixture")
            with patch.object(server,"__file__",str(root/"server.py")):
                code,_,body=self.call("/updates/latest.json");self.assertEqual(code,200);self.assertEqual(json.loads(body)["versionCode"],41)
                self.assertEqual(self.call("/updates/ase-kwe-kesan-0.0.18.apk")[0],200)

    def test_transcription_keys_are_admin_only_masked_and_clearable(self):
        code,_,body=self.call("/api/register","POST",data=json.dumps({"name":"Conta","login":"transcribe.member","password":"senha-de-teste-123"}).encode())
        member=json.loads(body)["token"]
        self.assertEqual(self.call("/api/admin/transcription-keys",token=member)[0],403)
        self.assertEqual(self.call("/api/admin/transcription-keys","POST",token=member,data=b'{"primaryKey":"fake-google-key-123456789012345"}')[0],403)
        code,_,body=self.call("/api/login","POST",data=json.dumps({"login":"admin","password":"senha-admin-de-teste-123"}).encode())
        admin=json.loads(body)["token"]
        data={"qwenKey":"fake-qwen-key-123456789012345","qwenWorkspace":"workspace-12345","qwenRegion":"singapore","primaryKey":"fake-google-key-123456789012345","fallbackKey":"fake-google-key-987654321098765","deepseekKey":"fake-deepseek-key-123456789012"}
        code,_,body=self.call("/api/admin/transcription-keys","POST",admin,json.dumps(data).encode())
        self.assertEqual(code,200);self.assertNotIn("fake-google-key",body.decode());self.assertNotIn("fake-qwen-key",body.decode());self.assertNotIn("fake-deepseek-key",body.decode());self.assertIn("Gemini",body.decode());self.assertTrue(json.loads(body)["qwen"]["configured"])
        code,_,body=self.call("/api/admin/transcription-keys",token=admin)
        self.assertEqual(code,200);self.assertNotIn("fake-google-key",body.decode());self.assertNotIn("fake-qwen-key",body.decode());self.assertNotIn("fake-deepseek-key",body.decode());self.assertIn("••••2345",body.decode());self.assertIn("••••8765",body.decode())
        self.assertEqual(self.call("/api/admin/transcription-keys","POST",admin,b'{"clear":true}')[0],200)

    def test_public_transcription_requires_config_and_valid_wav(self):
        server.save_transcription_keys(self.root,{"clear":True})
        code,_,body=self.call("/api/transcribe","POST",data=audio(),headers={"Content-Type":"audio/wav"})
        self.assertEqual(code,503);self.assertIn("painel administrativo",json.loads(body)["error"])
        self.assertEqual(self.call("/api/transcribe","POST",data=b"not audio")[0],400)

    def test_public_transcription_returns_word_timed_rows(self):
        rows=[{"start":0.1,"end":0.9,"text":"Exu chegou","words":[{"word":"Exu","start":0.1,"end":0.4},{"word":"chegou","start":0.5,"end":0.9}],"timing":"word"}]
        with patch.object(server,"transcribe_audio",return_value=(rows,"Exu chegou","gemini-transcribe-1")):
            code,_,body=self.call("/api/transcribe","POST",data=audio(),headers={"Content-Type":"audio/wav"})
        self.assertEqual(code,200);result=json.loads(body);self.assertEqual(result["engine"],"gemini-transcribe-1");self.assertEqual(result["timing"],"word");self.assertEqual(result["rows"][0]["words"][0]["word"],"Exu")

    def test_resumable_audio_and_suggestions(self):
        sid="e"*32;sha="f"*64;meta={"title":"Canto de intervalo","singer":"Voz","category":"Exu","duration":1,"rows":[]}
        with server.connect(self.root) as db:db.execute("INSERT INTO songs(id,metadata,sha256,revision,updated,owner) VALUES(?,?,?,?,?,?)",(sid,json.dumps(meta),sha,1,1,"admin"))
        audio_path=self.root/"audio"/(sha+".wav");audio_path.write_bytes(bytes(range(10)))
        code,headers,body=self.call("/api/songs/"+sid+"/audio",headers={"Range":"bytes=4-"})
        self.assertEqual(code,206);self.assertEqual(headers["Accept-Ranges"],"bytes");self.assertEqual(headers["Content-Range"],"bytes 4-9/10");self.assertEqual(body,bytes(range(4,10)))
        code,_,body=self.call("/api/songs/"+sid+"/suggestions","POST",data=json.dumps({"body":"Trocar 'show' por 'Exu' no segundo verso."}).encode())
        self.assertEqual(code,201);suggestion_id=json.loads(body)["id"];self.assertEqual(json.loads(body)["message"],"Sugestão enviada para revisão.")
        code,_,body=self.call("/api/admin/suggestions",token=self.admin);self.assertEqual(code,200);self.assertEqual(json.loads(body)["suggestions"][0]["songId"],sid)
        self.assertEqual(self.call("/api/admin/suggestions",token=self.member("Pessoa Revisora")['token'])[0],403)
        self.assertEqual(self.call("/api/admin/suggestions/"+suggestion_id,"PATCH",self.admin,b'{}')[0],200)
        self.assertEqual(json.loads(self.call("/api/admin/suggestions",token=self.admin)[2])["suggestions"],[])

    def test_gemini_transcribe_request_word_timestamps_and_fallback(self):
        server.save_transcription_keys(self.root,{"primaryKey":"fake-google-key-123456789012345","fallbackKey":""})
        annotations=[{"type":"word_info","text":"Exu","start_offset":"0.100s","end_offset":"0.400s"},
            {"type":"word_info","text":"chegou","start_offset":"0.500s","end_offset":"0.900s"}]
        response={"output_text":"Exu chegou","steps":[{"content":[{"annotations":annotations}]}]}
        class Reply:
            headers={}
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def read(self):return json.dumps(response).encode()
        with patch.object(server,"_gemini_upload",return_value=("files/test","https://files.google.test/test","audio/wav")), patch.object(server,"_gemini_delete_file"), patch.object(server,"urlopen",return_value=Reply()) as request:
            rows,transcript=server._gemini_one("fake-google-key-123456789012345",audio(),1.0)
        payload=json.loads(request.call_args.args[0].data)
        self.assertEqual(transcript,"Exu chegou");self.assertEqual(rows[0]["timing"],"word");self.assertEqual(rows[0]["words"][0]["start"],0.1)
        self.assertEqual(payload["model"],"gemini-transcribe-1");self.assertEqual(payload["generation_config"]["transcription_config"]["language_codes"],["pt-BR"])
        self.assertEqual(payload["generation_config"]["transcription_config"]["mode"]["timestamp_granularities"],["word"])
        self.assertEqual(request.call_args.args[0].get_header("X-goog-api-key"),"fake-google-key-123456789012345")
        server.save_transcription_keys(self.root,{"primaryKey":"fake-primary-google-key-123456789","fallbackKey":"fake-fallback-google-key-123456789"})
        fallback_result=([{"start":0,"end":1,"text":"Exu","words":[],"timing":"estimated-verse"}],"Exu")
        with patch.object(server,"_gemini_one",side_effect=[RuntimeError("primary failed"),fallback_result]) as attempt:
            actual=server.transcribe_audio(self.root,audio(),1.0)
        self.assertEqual(attempt.call_count,2);self.assertEqual(attempt.call_args.args[0],"fake-fallback-google-key-123456789")
        self.assertEqual(actual,(*fallback_result,"gemini-transcribe-1"))
        server.save_transcription_keys(self.root,{"clear":True})
    def test_qwen_primary_and_gemini_fallback(self):
        server.save_transcription_keys(self.root,{"primaryKey":"fake-primary-google-key-123456789","qwenKey":"fake-qwen-key-123456789012345","qwenWorkspace":"workspace-123","qwenRegion":"singapore"})
        result=([{"start":0,"end":1,"text":"Exu","words":[]}],"Exu")
        with patch.object(server,"_qwen_one",return_value=result) as qwen, patch.object(server,"_gemini_one",return_value=result) as gemini:
            self.assertEqual(server.transcribe_audio(self.root,audio(),1.0),(*result,"qwen-audio-3.1-asr-flash"))
            qwen.assert_called_once();gemini.assert_not_called()
            qwen.side_effect=RuntimeError("unavailable")
            self.assertEqual(server.transcribe_audio(self.root,audio(),1.0),(*result,"gemini-transcribe-1"))
            gemini.assert_called_once()
        server.save_transcription_keys(self.root,{"clear":True})

    def test_qwen_response_word_timing(self):
        response={"output":{"text":"Exu chegou","sentence":{"words":[{"text":"Exu","begin_time":100,"end_time":400},{"text":" chegou","begin_time":500,"end_time":900}]}}}
        class Reply:
            headers={}
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def read(self):return json.dumps(response).encode()
        with patch.object(server,"urlopen",return_value=Reply()) as request:
            rows,transcript=server._qwen_one("fake-key","workspace-123","singapore",audio(),1.0)
        self.assertEqual(transcript,"Exu chegou")
        self.assertEqual(rows[0]["words"][0]["start"],0.1)
        self.assertEqual(json.loads(request.call_args.args[0].data)["model"],"qwen-audio-3.1-asr-flash")

    def test_health_is_admin_only_and_does_not_expose_keys(self):
        member=self.member('Saude')['token']
        self.assertEqual(self.call('/api/admin/transcription-health','POST',member)[0],403)
        server.save_transcription_keys(self.root,{'primaryKey':'fake-google-key-123456789012345','qwenKey':'fake-qwen-key-123456789012345','qwenWorkspace':'workspace-123','qwenRegion':'singapore'})
        class Reply:
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def read(self,*args):return b'{}'
        with patch.object(server,'urlopen',return_value=Reply()):
            code,_,body=self.call('/api/admin/transcription-health','POST',self.admin)
        self.assertEqual(code,200);self.assertNotIn(b'fake-google',body);self.assertNotIn(b'fake-qwen',body)
        data=json.loads(body);self.assertEqual(data['qwen']['state'],'online');self.assertEqual(data['gemini']['state'],'online');self.assertEqual(data['geminiFallback']['state'],'unconfigured')
        server.save_transcription_keys(self.root,{'clear':True})

    def test_review_queue_admin_and_revision(self):
        sid="d"*32;meta={"title":"Revisão de teste","singer":"Voz","category":"Exu","duration":1,"rows":[{"start":0,"end":1,"text":"Exu","words":[]}]}
        with server.connect(self.root) as db:
            db.execute("INSERT INTO songs(id,metadata,sha256,revision,updated,owner) VALUES(?,?,?,?,?,?)",(sid,json.dumps(meta),"f"*64,1,1,"admin"))
            db.execute("INSERT INTO song_reviews(song_id,status,created) VALUES(?,'pending',?)",(sid,1))
        self.assertEqual(self.call("/api/admin/reviews")[0],401)
        self.assertEqual(self.call("/api/admin/reviews",token=self.member("Revisor")["token"])[0],403)
        code,_,body=self.call("/api/admin/reviews",token=self.admin)
        self.assertEqual(code,200);self.assertIn(sid,[r["id"] for r in json.loads(body)["reviews"]])
        self.assertTrue(next(r for r in json.loads(body)['reviews'] if r['id']==sid)['uploader'])
        self.assertEqual(self.call("/api/admin/reviews/"+sid,"PATCH",self.admin,headers={"If-Match":"0"})[0],409)
        self.assertEqual(self.call("/api/admin/reviews/"+sid,"PATCH",self.admin,headers={"If-Match":"1"})[0],200)
        self.assertNotIn(sid,[r["id"] for r in json.loads(self.call("/api/admin/reviews",token=self.admin)[2])["reviews"]])

    def test_sync_lyrics_is_preview_and_rejects_mismatch(self):
        sid=__import__('uuid').uuid4().hex;sha='a'*64
        meta={'title':'Teste sync','singer':'Voz','category':'Exu','duration':1,'rows':[{'start':0,'end':1,'text':'Exu chegou','words':[]}]}
        with server.connect(self.root) as db:
            db.execute('INSERT INTO songs(id,metadata,sha256,revision,updated,owner) VALUES(?,?,?,?,?,?)',(sid,json.dumps(meta),sha,1,1,'admin'))
        (self.root/'audio'/(sha+'.wav')).write_bytes(audio())
        path='/api/songs/'+sid+'/sync-lyrics';headers={'If-Match':'1'}
        self.assertEqual(self.call(path,'POST',self.member('Sincronizador')['token'],headers=headers)[0],403)
        self.assertEqual(self.call(path,'POST',self.admin,headers={'If-Match':'0'})[0],409)
        words=[{'word':'Exu','start':0.1,'end':0.4},{'word':'chegou','start':0.5,'end':0.9}]
        with patch.object(server,'transcribe_audio',return_value=([{'words':words,'timing':'word'}],'Exu chegou','test')):
            code,_,body=self.call(path,'POST',self.admin,headers=headers)
        self.assertEqual(code,200);self.assertEqual(json.loads(body)['rows'][0]['text'],'Exu chegou')
        with patch.object(server,'transcribe_audio',return_value=([{'words':[]}],'','test')):
            self.assertEqual(self.call(path,'POST',self.admin,headers=headers)[0],422)
        self.assertEqual(json.loads(self.call('/api/songs/'+sid)[2])['revision'],1)

    def test_alignment_rejects_missing_repeated_verses_and_estimates(self):
        words=[{'word':'Exu','start':0.1,'end':0.4},{'word':'chegou','start':0.5,'end':0.9}]
        source=[{'words':words,'timing':'word'}]
        with self.assertRaisesRegex(ValueError,'correspondência incerta'):
            server.transcription_quality.align_existing_lyrics(['Exu chegou','Exu chegou'],2,source)
        with self.assertRaisesRegex(ValueError,'tempos de palavras'):
            server.transcription_quality.align_existing_lyrics(['Exu chegou'],1,[{'words':words,'timing':'word-aligned-estimate'}])
        rows=server.transcription_quality.align_existing_lyrics(['Exu chegou'],1,source)
        self.assertEqual(rows[0]['start'],0.1)

    def test_sync_quality_failure_tries_gemini(self):
        server.save_transcription_keys(self.root,{'primaryKey':'fake-google-key-123456789012345',
            'qwenKey':'fake-qwen-key-123456789012345','qwenWorkspace':'workspace-123','qwenRegion':'singapore'})
        bad=[{'timing':'estimated-verse','words':[]}]
        good=[{'timing':'word','words':[{'word':'Exu','start':0.1,'end':0.9}]}]
        validate=lambda rows:server.transcription_quality.align_existing_lyrics(['Exu'],1,rows)
        with patch.object(server,'_qwen_one',return_value=(bad,'Exu')),patch.object(server,'_gemini_one',return_value=(good,'Exu')) as fallback:
            rows,_,engine=server.transcribe_audio(self.root,audio(),1,validator=validate)
        self.assertEqual(engine,'gemini-transcribe-1');fallback.assert_called_once()
        server.save_transcription_keys(self.root,{'clear':True})

    def test_same_alignment_detects_repeated_timestamps(self):
        old=[{'text':'Exu chegou','start':1,'end':2,'words':[
            {'word':'Exu','start':1,'end':1.4},{'word':'chegou','start':1.5,'end':2}]}]
        import copy
        new=copy.deepcopy(old)
        self.assertTrue(server.transcription_quality.same_alignment(old,new))
        new[0]['words'][0]['start']=1.3
        self.assertFalse(server.transcription_quality.same_alignment(old,new))
        new[0]['text']='Outra linha'
        self.assertFalse(server.transcription_quality.same_alignment(old,new))

    def test_public_account_registration_and_login(self):
        code,_,body=self.call("/api/register","POST",data=json.dumps({"name":"Conta Teste","login":"conta.teste","password":"senha-de-teste-123"}).encode())
        self.assertEqual(code,201);created=json.loads(body);self.assertTrue(created["token"])
        code,_,body=self.call("/api/me",token=created["token"]);self.assertEqual(code,200);self.assertEqual(json.loads(body)["name"],"Conta Teste")
        code,_,body=self.call("/api/login","POST",data=json.dumps({"login":"conta.teste","password":"senha-de-teste-123"}).encode())
        self.assertEqual(code,200);logged=json.loads(body);self.assertNotEqual(logged["token"],created["token"])
        self.assertEqual(self.call("/api/catalog")[0],200)
        self.assertEqual(self.call("/api/login","POST",data=json.dumps({"login":"conta.teste","password":"senha-errada-123"}).encode())[0],401)
        code,_,body=self.call("/api/login","POST",data=json.dumps({"login":"admin","password":"senha-admin-de-teste-123"}).encode())
        self.assertEqual(code,200);admin=json.loads(body);self.assertEqual(admin["role"],"admin")
        sid="9"*32;original={"title":"Nome antigo","singer":"Voz","category":"Exu","rows":[{"start":0,"end":1,"text":"transcrição errada","words":[{"word":"transcrição","start":0,"end":0.5},{"word":"errada","start":0.5,"end":1}]}],"notes":"","duration":1}
        with server.connect(self.root) as db:db.execute("INSERT INTO songs(id,metadata,sha256,revision,updated,owner) VALUES (?,?,?,?,?,?)",(sid,json.dumps(original),"a"*64,1,1,"admin"))
        changed={**original,"title":"Nome corrigido","rows":[{"start":0,"end":1,"text":"transcrição corrigida","words":[{"word":"transcrição","start":0,"end":0.5},{"word":"corrigida","start":0.5,"end":1}]}]}
        self.assertEqual(self.call("/api/songs/"+sid,"PATCH",created["token"],json.dumps(changed).encode(),{"If-Match":"1"})[0],403)
        code,_,body=self.call("/api/songs/"+sid,"PATCH",admin["token"],json.dumps(changed).encode(),{"If-Match":"1"})
        self.assertEqual(code,200);saved=json.loads(self.call("/api/songs/"+sid,token=admin["token"])[2]);self.assertEqual(saved["title"],"Nome corrigido");self.assertEqual(saved["rows"][0]["text"],"transcrição corrigida")
        history='/api/admin/songs/'+sid+'/history'
        self.assertEqual(self.call(history,token=created['token'])[0],403)
        code,_,body=self.call(history,token=admin['token']);self.assertEqual(code,200)
        self.assertEqual(json.loads(body)['versions'][0]['metadata']['title'],'Nome antigo')
        self.assertEqual(self.call("/api/songs/"+sid,"DELETE",created["token"],headers={"If-Match":"2"})[0],403)
        self.assertEqual(self.call("/api/songs/"+sid,"DELETE",admin["token"],headers={"If-Match":"2"})[0],200)

if __name__=="__main__":unittest.main()

