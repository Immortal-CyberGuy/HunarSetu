import base64
import io
import json
import os
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import MagicMock, patch

import ssl
from urllib.error import HTTPError, URLError
from fastapi import FastAPI, HTTPException

from server import learner_coach as coach
from tests.backend_sharing_test import call


def output(intent="status", speech="Where was I?", reply="You finished step two and heard step three."):
    return dict(intent=intent, transcript=speech, detectedLanguage="en-IN", language="en-IN", reply=reply)


class LearnerCoachTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.directory = Path(self.tmp.name)
        self.env = patch.dict(os.environ, {"GEMINI_API_KEY":"", "GOOGLE_API_KEY":"", "TALIM_GEMINI_MODEL":""})
        self.env.start()
        self.addCleanup(self.env.stop)
        self.context = dict(title="Border", instruction="Tie three cream knots.", selected=3, total=6,
                            confirmed=2, lastPlayed=3, awaitingConfirmation=False)
        self.provider = MagicMock(return_value=output())
        self.speaker = MagicMock(return_value=b'fixture-audio')

    def app(self, enable=True):
        if enable:
            (self.directory/".env").write_text("GEMINI_API_KEY=synthetic-test-token\n", encoding="utf8")
        app = FastAPI()
        app.include_router(coach.learner_router(self.directory, self.provider, self.speaker))
        return app

    async def post(self, app, fields=None, origin="http://localhost", chunks=None):
        body = {"replyLanguage":"en-IN", "context":self.context, **(fields or {"text":"Where was I?"})}
        status, raw = await call(app, "POST", "/api/learner/turn",
                                 chunks if chunks is not None else [json.dumps(body).encode()],
                                 [(b"content-type",b"application/json"),(b"origin",origin.encode())])
        return status, json.loads(raw)

    async def test_keyless_startup_and_native_dotenv_and_shell_precedence(self):
        app = self.app(False)
        status, raw = await call(app,"GET","/api/learner/coach")
        self.assertEqual(status,200)
        self.assertFalse(json.loads(raw)["available"])
        self.assertEqual((await self.post(app))[1]["detail"]["code"],"not_configured")
        (self.directory/".env").write_text("GEMINI_API_KEY='fake-file-key'\nTALIM_GEMINI_MODEL=gemini-test\n",encoding="utf8")
        self.assertEqual(coach.config(self.directory),("fake-file-key","gemini-test"))
        with patch.dict(os.environ,{"GOOGLE_API_KEY":"fake-env-key"}):
            self.assertEqual(coach.config(self.directory),("fake-env-key","gemini-test"))
        self.provider.assert_not_called()

    async def test_text_turn_uses_only_explicit_context_and_language(self):
        app=self.app()
        status, body=await self.post(app, {"text":"Which step am I on?"})
        self.assertEqual(status,200)
        self.assertEqual(body["action"],"status")
        request,key,_=self.provider.call_args.args
        self.assertEqual(key,"synthetic-test-token")
        parts=request["contents"][0]["parts"]
        submitted=json.loads(parts[0]["text"])
        self.assertEqual(submitted["practice"]["confirmed"],2)
        self.assertEqual(submitted["replyLanguage"],"en-IN")
        self.assertEqual(json.loads(parts[1]["text"])["learnerSaid"],"Which step am I on?")
        self.assertNotIn(key,json.dumps(body))

    async def test_audio_validated_and_only_pcm_forwarded_for_translation(self):
        app=self.app()
        wav=io.BytesIO()
        with wave.open(wav,"wb") as file:
            file.setparams((1,2,16000,0,"NONE","not compressed")); file.writeframes(b"\x40\x01"*3200)
        self.provider.return_value = dict(intent="translate",transcript="தமிழில் சொல்லுங்கள்",detectedLanguage="ta",language="ta",reply="மூன்று கிரீம் நிற முடிச்சுகள் போடுங்கள்.")
        encoded=base64.b64encode(wav.getvalue()+b"discard-me").decode()
        status,body=await self.post(app,{"audio":encoded, "replyLanguage":"ta"})
        self.assertEqual((status,body["action"],body["language"]),(200,"translate","ta"))
        part=self.provider.call_args.args[0]["contents"][0]["parts"][1]["inlineData"]
        self.assertEqual(base64.b64decode(part["data"]),wav.getvalue())

    async def test_unsafe_or_invalid_envelopes_never_contact_provider(self):
        app=self.app()
        cases=({"text":"", "audio":"invalid"}, {"audio":"junk"}, {"text":"hi","admin":True},
               {"text":"hi","context":dict(self.context,selected=99)}, {"text":"hi","replyLanguage":"<svg>"})
        for fields in cases:
            self.assertEqual((await self.post(app,fields))[0],422)
        self.assertEqual((await self.post(app,origin="http://foreign-host"))[0],403)
        self.assertEqual((await self.post(app,chunks=[b"0"*(coach.MAX_BODY+1)]))[0],413)
        self.provider.assert_not_called()

    async def test_model_cannot_change_progress_without_matching_pending_confirmation(self):
        app=self.app()
        scenarios=(("complete","I've finished.",False,False,"checkNext"),
                   ("undo","Undo that.",False,False,"checkUndo"), ("affirm","yes",False,False,"clarify"),
                   ("affirm","हाँ",True,False,"done"), ("affirm","ஆம்",False,True,"undo"),
                   ("affirm","no, not yet",True,False,"clarify"), ("affirm","yes but wait",False,True,"clarify"),
                   ("affirm","",True,False,"clarify"))
        for intent,utterance,done,undo,expected in scenarios:
            with self.subTest(intent=intent,utterance=utterance):
                self.provider.return_value=output(intent,speech=utterance)
                ctx=dict(self.context,awaitingConfirmation=done,awaitingUndo=undo)
                status,result=await self.post(app,{"text":utterance or "background", "context":ctx})
                self.assertEqual((status,result["action"]),(200,expected))

    async def test_provider_output_is_checked_and_credentials_are_not_exposed(self):
        app=self.app()
        for obj in [output("runCode"),dict(output(), language="bad!"), {"bogus":"x"},None]:
            self.provider.return_value=obj
            status,data=await self.post(app)
            self.assertEqual(status,502)
            self.assertEqual(data["detail"]["code"],"invalid_reply")
            self.assertNotIn("synthetic-test-token",str(data))

    def test_provider_rest_audio_shape_and_error_handling(self):
        raw=json.dumps({"candidates":[{"finishReason":"STOP","content":{"parts":[
            {"text":"ignored","thought":True},{"text":json.dumps(output())}]}}]}).encode()
        response=MagicMock()
        response.__enter__.return_value=response
        response.read1.side_effect=[raw,b""]
        opener=MagicMock()
        opener.open.return_value=response
        with patch("server.learner_coach.secure_google_opener",return_value=opener):
            self.assertEqual(coach.interpret({},"fake-test-token",coach.DEFAULT_MODEL),output())
            query=opener.open.call_args.args[0]
            self.assertNotIn("fake-test-token",query.full_url)
            self.assertEqual(query.get_header("X-goog-api-key"),"fake-test-token")
            for code in (403,429,500):
                opener.open.side_effect=HTTPError(query.full_url,code,"upstream",{},io.BytesIO(b'{}'))
                with self.assertRaises(HTTPException) as exc:
                    coach.interpret({},"fake-test-token",coach.DEFAULT_MODEL)
                self.assertNotIn("fake-test-token",str(exc.exception))
            for reason,code in [(TimeoutError(),"provider_timeout"),(ssl.SSLError("EOF"),"provider_network"),
                                (ssl.SSLCertVerificationError("unknown issuer"),"provider_tls")]:
                opener.open.side_effect=URLError(reason)
                with self.assertRaises(HTTPException) as exc:
                    coach.interpret({},"fake-test-token",coach.DEFAULT_MODEL)
                self.assertEqual(exc.exception.detail["code"],code)
        self.assertIsNone(coach.NoGoogleRedirect().redirect_request(None,None,302,"",{},"https://elsewhere.invalid"))

    async def test_cloud_voice_is_on_demand_bound_to_reply_and_single_use(self):
        app = self.app()
        _, result = await self.post(app)
        self.speaker.assert_not_called()
        path = "/api/learner/speech/" + result["speechToken"]
        status, _ = await call(app, "POST", path, [], [(b"origin", b"https://foreign.invalid")])
        self.assertEqual(status, 403)
        status, body = await call(app, "POST", path)
        self.assertEqual((status, body), (200, b"fixture-audio"))
        self.speaker.assert_called_once_with(result["reply"], "synthetic-test-token")
        self.assertEqual((await call(app, "POST", path))[0], 404)
        self.provider.return_value = output("affirm", "yes")
        _, accepted = await self.post(app, {"text":"yes", "context":dict(self.context,awaitingConfirmation=True)})
        self.assertNotIn("speechToken", accepted)

    def test_google_tts_requests_verbatim_stateless_wav(self):
        wav = io.BytesIO()
        with wave.open(wav, "wb") as handle:
            handle.setparams((1,2,24000,0,"NONE","")); handle.writeframes(b"\x00\x00"*2400)
        data = base64.b64encode(wav.getvalue()).decode()
        output = {"steps":[{"type":"model_output","content":[{"type":"audio","data":data}]}]}
        with patch("server.learner_coach.google_json",return_value=output) as google:
            self.assertEqual(coach.synthesize("तीन गाँठें", "fake-key"), wav.getvalue())
            payload = google.call_args.args[1]
            self.assertFalse(payload["store"])
            self.assertEqual(payload["input"][0]["content"][0]["text"], "तीन गाँठें")
        with patch("server.learner_coach.google_json", return_value={"steps":[]}), self.assertRaises(HTTPException):
            coach.synthesize("hi", "fake-key")


    async def test_vetted_narration_uses_only_catalog_words_and_caches_audio(self):
        folder = self.directory/"web/assets"
        (folder/"lessons").mkdir(parents=True)
        (folder/"lessons/catalog.json").write_text(json.dumps({"hi-plain-weave-v1":{"ta":["முதலாவது","இரண்டாவது"]}}), encoding="utf8")
        (folder/"learner-progress.json").write_text(json.dumps({"ta":{"confirmed":"முடித்தது","played":"கேட்டது",
                                                                  "confirmDone":"முடித்தீர்களா?","confirmUndo":"திரும்பவா?",
                                                                  "status_completed":"படி {step} முடிந்தது.",
                                                                  "status_none_completed":"முதல் படி முடியவில்லை.",
                                                                  "status_played":"கடைசியாகக் கேட்டது படி {step}.",
                                                                  "status_none_played":"இன்னும் கேட்கவில்லை."}}), encoding="utf8")
        app = self.app()
        fields = dict(lessonId="hi-plain-weave-v1",selected=2,total=2,confirmed=1,lastPlayed=2,language="ta-IN",kind="instruction")
        async def narrate(data):
            return await call(app,"POST","/api/learner/narration",[json.dumps(data).encode()],[(b"content-type",b"application/json")])
        self.assertEqual((await narrate(fields))[0],200)
        self.assertEqual((await narrate(fields))[0],200)
        self.speaker.assert_called_once_with("இரண்டாவது","synthetic-test-token")
        self.assertEqual((await narrate(dict(fields,kind="status")))[0],200)
        self.assertEqual(self.speaker.call_args.args[0], "படி 1 முடிந்தது. கடைசியாகக் கேட்டது படி 2.")
        self.assertEqual((await narrate(dict(fields,kind="confirmUndo")))[0],200)
        self.assertEqual(self.speaker.call_args.args[0], "திரும்பவா?")
        self.assertEqual((await narrate(dict(fields,text="Speak arbitrary words")))[0],422)
        self.assertEqual((await narrate(dict(fields,lessonId="personal")))[0],404)
        self.assertEqual((await narrate(dict(fields,selected=3)))[0],422)

    def test_errors_are_classified_without_echoing_provider_messages(self):
        for http, details, code in [
            (400,{"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]},"credential_rejected"),
            (404,{"status":"NOT_FOUND"},"model_unavailable"),
            (429,{"status":"RESOURCE_EXHAUSTED"},"provider_busy"),
            (504,{"status":"DEADLINE_EXCEEDED"},"provider_timeout"),
        ]:
            details["message"] = "private input"
            error=coach.provider_failure(http,json.dumps({"error":details}).encode())
            self.assertEqual(error.detail["code"],code)
            self.assertNotIn("private input",str(error))


    async def test_saved_position_and_speech_use_the_same_authoritative_localized_counters(self):
        folder = self.directory/"web/assets"
        folder.mkdir(parents=True)
        source = Path(__file__).resolve().parents[1]/"web/assets/learner-progress.json"
        (folder/"learner-progress.json").write_bytes(source.read_bytes())
        locales = json.loads(source.read_text(encoding="utf8"))
        app = self.app()
        self.provider.return_value = dict(output(reply="Step five is playing now."), detectedLanguage="hi-IN")
        for chosen in [*locales, "auto"]:
            with self.subTest(chosen=chosen):
                region = chosen if chosen=="auto" else chosen+"-IN"
                locale = chosen if chosen!="auto" else "hi"
                ctx = dict(self.context, confirmed=0, lastPlayed=None) if chosen=="auto" else self.context
                status, response = await self.post(app, {"text":"Where was I?", "replyLanguage":region, "context":ctx})
                self.assertEqual(status,200)
                labels = locales[locale]
                expected = ((labels['status_completed'].replace("{step}","2") + " " + labels['status_played'].replace("{step}","3"))
                            if chosen != "auto" else labels['status_none_completed'] + " " + labels['status_none_played'])
                self.assertEqual(response["reply"],expected)
                self.assertEqual(response["language"],"hi-IN" if chosen=="auto" else region)
                status,_ = await call(app,"POST","/api/learner/speech/" + response["speechToken"])
                self.assertEqual(status,200)
                self.assertEqual(self.speaker.call_args.args[0],expected)
