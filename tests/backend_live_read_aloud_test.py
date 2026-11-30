import base64
import io
import json
import os
import struct
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, Mock, patch

from fastapi import FastAPI, HTTPException

from server import learner_coach as coach
from server import read_aloud
from tests.backend_sharing_test import call


class ReadAloudTests(unittest.IsolatedAsyncioTestCase):
    script = "लाल रंग की दो गाँठें बाँधिए।"
    pcm = struct.pack("<hh",710,-710) * 3000

    def test_transcript_sound_and_limits(self):
        with wave.open(io.BytesIO(read_aloud.checked_wave(self.script,self.script.rstrip("।"),self.pcm))) as wav:
            self.assertEqual((wav.getframerate(),wav.getnchannels(),wav.getsampwidth()),(24000,1,2))
            self.assertEqual(wav.readframes(wav.getnframes()),self.pcm)
        expected=read_aloud.spoken_text(self.script)
        self.assertEqual(read_aloud.append_caption("लाल रंग की दो","गाँठें बाँधिए।",expected),self.script)
        self.assertEqual(read_aloud.append_caption("लाल रंग की दो गाँ","ठें बाँधिए।",expected),self.script)
        for changed in ("लाल रंग की तीन गाँठें बाँधिए।","Sure. "+self.script,""):
            with self.assertRaises(HTTPException):
                read_aloud.checked_wave(self.script,changed,self.pcm)
        for silent in (b"",b"\x00"*9000,b"\x20\x20"*9000,b"x",b"x"*(read_aloud.MAX_PCM+2)):
            with self.assertRaises(HTTPException):
                read_aloud.checked_wave(self.script,self.script,silent)
        for source,different in (("1.5 mm","15 mm"),("-2°","2°"),("20%","20"),("now here","nowhere")):
            self.assertNotEqual(read_aloud.spoken_text(source),read_aloud.spoken_text(different))

    async def test_reread_requires_mismatch_and_only_the_verified_take_is_returned(self):
        def turn(text,pcm):
            return json.dumps({"serverContent":{"outputTranscription":{"text":text},"modelTurn":{"parts":[{
                "inlineData":{"mimeType":"audio/pcm;rate=24000","data":base64.b64encode(pcm).decode()}}]},
                "turnComplete":True}},ensure_ascii=False)
        wrong="लाल रंग की तीन गाँठें बाँधिए।"
        first=turn(wrong,struct.pack("<hh",1235,-1235)*3000)
        good=turn(self.script,self.pcm)
        def transport(*responses):
            socket=AsyncMock()
            socket.recv.side_effect=[json.dumps({"setupComplete":{}}),*responses]
            conn=MagicMock()
            conn.__aenter__.return_value=socket
            return conn,socket
        conn,sock=transport(first,good)
        with patch.object(read_aloud,"GoogleConnection",return_value=conn) as connect:
            wav=await read_aloud.read_turn("fake","gemini-test",self.script,"hi",15)
        self.assertEqual(connect.call_count,1)
        self.assertEqual(sock.send.await_count,3)
        with wave.open(io.BytesIO(wav)) as stream:
            self.assertEqual(stream.readframes(stream.getnframes()),self.pcm)
        for responses, code, count in (([first,first],"unverified_speech",3),
                                       ([json.dumps({"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}})],"provider_busy",2),
                                       ([turn(self.script,b"\0"*12000)],"invalid_audio",2)):
            conn,sock=transport(*responses)
            with patch.object(read_aloud,"GoogleConnection",return_value=conn),self.assertRaises(HTTPException) as err:
                await read_aloud.read_turn("fake","gemini-test",self.script,"hi",15)
            self.assertEqual(err.exception.detail["code"],code)
            self.assertEqual(sock.send.await_count,count)

    async def test_router_caches_fallback_and_all_speech_paths_consider_native_availability(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root/"web/assets/lessons").mkdir(parents=True)
            (root/"web/assets/lessons/catalog.json").write_text(json.dumps({"sample-v1":{"hi":[self.script]}}),encoding="utf8")
            env = {"GEMINI_API_KEY":"test-first","GEMINI_API_KEY_2":"test-second","GEMINI_API_KEY_3":"","GOOGLE_API_KEY":"",
                   "HUNARSETU_GEMINI_LIVE_MODEL":"gemini-test-live","HUNARSETU_LESSON_DIR":str(root/'cache')}
            wav = read_aloud.checked_wave(self.script,self.script,self.pcm)
            reader=Mock(return_value=wav)
            with patch.dict(os.environ,env), patch.object(coach,"google_json",side_effect=coach.quota_error(300)) as conventional:
                app=FastAPI(); app.include_router(coach.learner_router(root,live_reader=reader))
                headers=[(b"content-type",b"application/json")]
                body={"kind":"instruction","selected":1,"total":1,"confirmed":0,"lastPlayed":None,"lessonId":"sample-v1","language":"hi"}
                async def post(path,data):
                    return await call(app,"POST",path,[json.dumps(data).encode()],headers)
                self.assertEqual(await post("/api/learner/narration",body),(200,wav))
                self.assertEqual(await post("/api/learner/narration",body),(200,wav))
                self.assertEqual(reader.call_count,1)
                self.assertEqual(conventional.call_count,2)
                self.assertEqual([a.args[2] for a in conventional.call_args_list],["test-first","test-first"])
                self.assertEqual(reader.call_args.args[:4],("test-first","gemini-test-live",self.script,"hi"))
                fields={"instruction":self.script,"sourceLanguage":"hi","language":"hi"}
                _,step=await post("/api/learner/lesson-step",fields)
                first="/api/learner/speech/"+json.loads(step)["speechToken"]
                self.assertEqual(await post(first,{}),(200,wav))
                self.assertEqual(reader.call_count,2)
                self.assertEqual(conventional.call_count,2)
                self.assertEqual((await post(first,{}))[0],404)
                reader.side_effect=coach.quota_error(45)
                _,step=await post("/api/learner/lesson-step",fields)
                second="/api/learner/speech/"+json.loads(step)["speechToken"]
                for _ in range(2):
                    status,raw=await post(second,{})
                    self.assertEqual(status,429)
                    self.assertLessEqual(json.loads(raw)["detail"]["retryAfterSeconds"],45)
                self.assertEqual(reader.call_count,3)
                self.assertEqual(conventional.call_count,2)
                self.assertEqual(await post("/api/learner/narration",body),(200,wav))
                self.assertEqual(reader.call_count,3)

    def test_credentials_and_unverified_speech_cannot_trigger_duplicate_attempts(self):
        denied=coach.problem(503,"credential_rejected","Denied")
        reader=Mock(side_effect=coach.problem(502,"unverified_speech","Mismatch"))
        with patch.object(coach,"google_json",side_effect=denied):
            with self.assertRaises(HTTPException) as err:
                coach.synthesize(self.script,"key","hi",live_model="gemini-test",live_reader=reader)
            self.assertEqual(err.exception.detail["code"],"credential_rejected")
        reader.assert_not_called()
        with patch.object(coach,"google_json",side_effect=coach.quota_error(10)):
            with self.assertRaises(HTTPException) as err:
                coach.synthesize(self.script,"key","hi",live_model="gemini-test",live_reader=reader)
            self.assertEqual(err.exception.detail["code"],"unverified_speech")
            self.assertEqual(reader.call_count,1)
