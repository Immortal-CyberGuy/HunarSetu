import asyncio
import base64
import io
import json
import os
import tempfile
import threading
import time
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
        self.env = patch.dict(os.environ, {"GEMINI_API_KEY":"", "GOOGLE_API_KEY":"", "GEMINI_API_KEY_2":"",
                                          "GEMINI_API_KEY_3":"", "HUNARSETU_GEMINI_MODEL":"", "TALIM_GEMINI_MODEL":"",
                                          "HUNARSETU_LESSON_DIR":str(self.directory / ".lesson-data")})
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
        with patch.dict(os.environ,{"HUNARSETU_GEMINI_MODEL":"gemini-new","TALIM_GEMINI_MODEL":"gemini-old"}):
            self.assertEqual(coach.config(self.directory),("fake-file-key","gemini-new"))
        self.provider.assert_not_called()

    async def test_credential_slots_rotate_between_turns_translations_and_speech(self):
        dotenv = self.directory / ".env"
        dotenv.write_text("GOOGLE_API_KEY=first\nGEMINI_API_KEY_2=second\nGEMINI_API_KEY_3=third\n", encoding="utf8")
        app = self.app(False)
        status, info = await call(app, "GET", "/api/learner/coach")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(info), {"available": True, "provider": "gemini", "model": coach.DEFAULT_MODEL})

        status, reply = await self.post(app)
        self.assertEqual(status, 200)
        self.assertEqual(self.provider.call_args.args[1], "first")
        self.assertEqual((await call(app, "POST", "/api/learner/speech/" + reply["speechToken"]))[0], 200)
        self.assertEqual(self.speaker.call_args.args[1], "second")

        # A same-language caption already has its text and consumes no provider slot.
        status, step = await self.step(app, {"language": "en", "sourceLanguage": "en", "instruction": "One knot."})
        self.assertEqual((status, step["translation"]), (200, "One knot."))
        self.assertEqual(self.provider.call_count, 1)
        self.provider.return_value = dict(intelligible=True, instruction="One knot.", translation="एक गाँठ।")
        status, step = await self.step(app, {"language": "hi", "sourceLanguage": "en", "instruction": "One knot."})
        self.assertEqual(status, 200)
        self.assertEqual(self.provider.call_args.args[1], "third")
        self.assertEqual((await call(app, "POST", "/api/learner/speech/" + step["speechToken"]))[0], 200)
        self.assertEqual(self.speaker.call_args.args[1], "first")

    def test_unused_and_duplicate_key_slots_do_not_weight_the_rotation(self):
        (self.directory / ".env").write_text("GOOGLE_API_KEY=one\nGEMINI_API_KEY_3=three\n", encoding="utf8")
        with patch.dict(os.environ, {"GEMINI_API_KEY_2": "one"}):
            self.assertEqual(coach.configured_keys(self.directory)[0], ("one", "three"))
        with patch.dict(os.environ, {"GEMINI_API_KEY": "override", "GEMINI_API_KEY_3": "override"}):
            self.assertEqual(coach.configured_keys(self.directory)[0], ("override",))

    async def test_provider_quota_sets_shared_retry_after_without_retrying_other_keys(self):
        (self.directory / ".env").write_text("GEMINI_API_KEY=first\nGEMINI_API_KEY_2=second\n", encoding="utf8")
        app = FastAPI()
        app.include_router(coach.learner_router(self.directory))
        response_headers = {}

        async def observed(scope, receive, send):
            async def capture(message):
                if message["type"] == "http.response.start":
                    response_headers.clear()
                    response_headers.update(message["headers"])
                await send(message)
            await app(scope, receive, capture)

        upstream_error = {"error": {"status": "RESOURCE_EXHAUSTED", "details": [
            {"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "12.7s"}]}}
        exhausted = HTTPError("https://example.invalid", 429, "Quota", {"Retry-After": "8"},
                              io.BytesIO(json.dumps(upstream_error).encode()))
        success_payload = {"candidates": [{"finishReason": "STOP", "content": {
            "parts": [{"text": json.dumps(output())}]}}]}
        good = MagicMock()
        good.__enter__.return_value = good
        good.read1.side_effect = [json.dumps(success_payload).encode(), b""]
        opener = MagicMock()
        opener.open.side_effect = [exhausted, good]

        with patch.object(coach, "secure_google_opener", return_value=opener), patch.object(coach, "time", wraps=time) as clock:
            for now, remaining in [(100, 13), (103, 10)]:
                clock.monotonic.return_value = now
                status, response = await self.post(observed)
                self.assertEqual(status, 429)
                self.assertEqual(response["detail"]["retryAfterSeconds"], remaining)
                self.assertEqual(response_headers[b"retry-after"], str(remaining).encode())
                self.assertEqual(opener.open.call_count, 1, "No other slot may retry a model in cooldown.")
            clock.monotonic.return_value = 113
            self.assertEqual((await self.post(observed))[0], 200)
            self.assertEqual(opener.open.call_count, 2)

    async def test_only_public_instructions_persist_and_catalog_edits_invalidate_old_audio(self):
        assets = self.directory / "web/assets"
        lessons = assets / "lessons"
        lessons.mkdir(parents=True)
        catalog = lessons / "catalog.json"
        catalog.write_text(json.dumps({"sample-v1": {"en": ["One red knot."]}}), encoding="utf8")
        (assets / "learner-progress.json").write_text(json.dumps({"en": {
            "status_completed": "You finished step {step}.", "status_played": "I last played step {step}."}}), encoding="utf8")
        selection = dict(lessonId="sample-v1", selected=1, total=1, confirmed=1,
                         lastPlayed=1, language="en", kind="instruction")

        async def narrate(app, kind):
            return await call(app, "POST", "/api/learner/narration",
                              [json.dumps(dict(selection, kind=kind)).encode()], [(b"content-type", b"application/json")])

        def wav(sample):
            buffer = io.BytesIO()
            with wave.open(buffer, "wb") as stream:
                stream.setparams((1, 2, 24000, 0, "NONE", ""))
                stream.writeframes(sample.to_bytes(2, "little") * 100)
            return buffer.getvalue()

        first, second = wav(1), wav(2)
        self.speaker.return_value = first
        app = self.app()
        self.assertEqual(await narrate(app, "instruction"), (200, first))
        self.assertEqual(self.speaker.call_count, 1)
        self.assertEqual(await narrate(self.app(), "instruction"), (200, first))
        self.assertEqual(self.speaker.call_count, 1, "Restart must reuse the public clip.")

        catalog.write_text(json.dumps({"sample-v1": {"en": ["Two blue knots."]}}), encoding="utf8")
        self.speaker.return_value = second
        self.assertEqual(await narrate(self.app(), "instruction"), (200, second))
        self.speaker.assert_called_with("Two blue knots.", "synthetic-test-token", "en")

        def disk_contents():
            return {p.relative_to(self.directory): p.read_bytes() for p in self.directory.rglob("*") if p.is_file()}

        before = disk_contents()
        self.assertEqual((await narrate(app, "status"))[0], 200)
        self.provider.return_value = output(intent="answer", speech="What is next?", reply="A private learner reply.")
        status, reply = await self.post(app, {"text": "What is next?"})
        self.assertEqual(status, 200)
        self.assertEqual((await call(app, "POST", "/api/learner/speech/" + reply["speechToken"]))[0], 200)
        self.assertEqual(disk_contents(), before, "Private answers and progress must stay in memory.")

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

    async def test_lesson_commands_are_independent_of_the_pending_question(self):
        app = self.app()
        cases = (
            ("complete", "पक्का पूरा हो गया, अगला बताओ", False, "done", "direct"),
            ("complete", "Ho gaya, next wala batao", True, "done", "direct"),
            ("next", "बस अगला बताओ", True, "next", None),
            ("uncertainComplete", "I think I am done", False, "checkNext", None),
            ("repeat", "हाँ, लेकिन फिर से सुनाओ", True, "repeat", None),
            ("status", "Yes, but where am I?", True, "status", None),
            ("answer", "पहले समझाओ कितनी गाँठें चाहिए?", True, "answer", None),
            ("negative", "Actually I haven't finished yet", True, "negative", None),
            ("pause", "रुको, अभी नहीं", True, "pause", None),
        )
        for intent, words, pending_done, action, authorization in cases:
            with self.subTest(words=words):
                self.provider.return_value = output(intent, speech=words)
                context = dict(self.context, awaitingConfirmation=pending_done)
                status, result = await self.post(app, {"text":words, "context":context})
                self.assertEqual((status, result["action"]), (200, action))
                self.assertEqual(result.get("authorization"), authorization)
                self.assertEqual(result.get("confirmed", False), action == "done")

    async def test_contextual_assent_is_bound_to_its_pending_operation(self):
        app = self.app()
        cases = (
            ("affirm", "yes", False, False, "clarify"),
            ("complete", "yes", False, False, "clarify"),
            ("complete", "हाँ", False, False, "clarify"),
            ("affirm", "हाँ", True, False, "done"),
            ("affirm", "Go ahead with that", True, False, "done"),
            ("affirm", "ஆம்", False, True, "undo"),
            ("undo", "Undo my last confirmation", False, False, "checkUndo"),
            ("undo", "Please undo the confirmation", False, True, "undo"),
            ("affirm", "no, not yet", True, False, "clarify"),
            ("affirm", "yes but wait", False, True, "clarify"),
            ("affirm", "", True, False, "clarify"),
        )
        for intent, words, done, undo, action in cases:
            with self.subTest(words=words):
                self.provider.return_value = output(intent, speech=words)
                context = dict(self.context, awaitingConfirmation=done, awaitingUndo=undo)
                status, result = await self.post(app, {"text":words or "background", "context":context})
                self.assertEqual((status, result["action"]), (200, action))
                mutates = action in ("done", "undo")
                self.assertEqual(result.get("confirmed", False), mutates)
                self.assertEqual(result.get("authorization"), "pending" if mutates else None)

    async def test_a_fabricated_typed_completion_transcript_cannot_mark_a_step(self):
        app = self.app()
        for intent, transcript in [("complete", "I finished"), ("affirm", "ठीक है")]:
            with self.subTest(intent=intent):
                self.provider.return_value = output(intent, speech=transcript)
                context = dict(self.context, awaitingConfirmation=True)
                status, result = await self.post(app, {"text":"Please explain the next knot", "context":context})
                self.assertEqual(status, 200)
                self.assertNotIn(result["action"], ("done","undo"))
                self.assertFalse(result.get("confirmed"))
                self.assertNotIn("authorization", result)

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
        self.speaker.assert_called_once_with(result["reply"], "synthetic-test-token", result["language"])
        self.assertEqual((await call(app, "POST", path))[0], 404)
        self.provider.return_value = output("affirm", "yes")
        _, accepted = await self.post(app, {"text":"yes", "context":dict(self.context,awaitingConfirmation=True)})
        self.assertNotIn("speechToken", accepted)

    async def test_private_reply_speech_ticket_survives_temporary_quota_failure(self):
        app = self.app()
        line = "पहले दो लाल गाँठें बाँधें।"
        self.provider.return_value = dict(output("answer", "Which colour?", line), language="hi")
        _, reply = await self.post(app, {"replyLanguage":"hi", "text":"Which colour?"})
        endpoint = "/api/learner/speech/" + reply["speechToken"]
        self.speaker.side_effect = [coach.problem(429, "provider_busy", "Try again shortly."), b"fixture-wav"]
        failed, body = await call(app, "POST", endpoint)
        self.assertEqual((failed, json.loads(body)["detail"]["code"]), (429, "provider_busy"))
        self.assertEqual(await call(app, "POST", endpoint), (200, b"fixture-wav"))
        self.assertEqual((await call(app, "POST", endpoint))[0], 404)
        self.assertEqual(self.provider.call_count, 1)
        self.assertEqual([args.args[0] for args in self.speaker.call_args_list], [line, line])

    async def test_concurrent_replays_of_one_reply_only_synthesize_it_once(self):
        app = self.app()
        _, reply = await self.post(app)
        endpoint = "/api/learner/speech/" + reply["speechToken"]
        entered, release = threading.Event(), threading.Event()

        def hold_synthesis(*_):
            entered.set()
            if not release.wait(10):
                raise RuntimeError("Test did not release speech request.")
            return b"one.wav"

        self.speaker.side_effect = hold_synthesis
        first = asyncio.create_task(call(app, "POST", endpoint))
        try:
            self.assertTrue(await asyncio.to_thread(entered.wait, 10))
            self.assertEqual((await call(app, "POST", endpoint))[0], 429)
            self.assertEqual(self.speaker.call_count, 1)
        finally:
            release.set()
        self.assertEqual(await first, (200, b"one.wav"))
        self.assertEqual((await call(app, "POST", endpoint))[0], 404)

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
        # A per-model quota must not silence the same approved text on the alternate voice model.
        busy = coach.problem(429, "provider_busy", "Quota exhausted")
        with patch("server.learner_coach.google_json", side_effect=[busy, output]) as google:
            self.assertEqual(coach.synthesize("तीन गाँठें", "fake-key", "hi"), wav.getvalue())
            requests = [entry.args[1] for entry in google.call_args_list]
            self.assertEqual([req["model"] for req in requests],
                             ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"])
            self.assertEqual(requests[0]["input"], requests[1]["input"])
            self.assertEqual(requests[1]["input"][0]["content"][0]["text"], "तीन गाँठें")
            self.assertTrue(all(not req["store"] for req in requests))
        denied = coach.problem(503, "credential_rejected", "Key rejected")
        with patch("server.learner_coach.google_json", side_effect=denied) as google:
            with self.assertRaises(HTTPException) as failure:
                coach.synthesize("तीन गाँठें", "fake-key", "hi")
            self.assertEqual(failure.exception.detail["code"], "credential_rejected")
            self.assertEqual(google.call_count, 1)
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
        self.speaker.assert_called_once_with("இரண்டாவது","synthetic-test-token","ta-in")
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

    async def step(self, app, fields, origin="http://localhost"):
        code, raw = await call(app, "POST", "/api/learner/lesson-step", [json.dumps(fields).encode()],
                               [(b"content-type", b"application/json"), (b"origin", origin.encode())])
        return code, json.loads(raw)

    async def test_private_step_source_and_translation_are_bound_to_the_spoken_reply(self):
        app = self.app()
        original = "Tie four red knots."
        self.provider.return_value = dict(intelligible=True, instruction="an edited line", translation="चार लाल गाँठें लगाएँ।")
        code, body = await self.step(app, dict(language="hi", sourceLanguage="en", instruction=original))
        self.assertEqual((code, body["instruction"], body["translation"], body["language"]),
                         (200, original, "चार लाल गाँठें लगाएँ।", "hi"))
        self.assertEqual(self.provider.call_args.args[0]["generationConfig"]["responseJsonSchema"], coach.STEP_SCHEMA)
        prompt = self.provider.call_args.args[0]["systemInstruction"]["parts"][0]["text"]
        self.assertIn(coach.WEAVING_TERMS, prompt)
        self.assertIn("গিঁট", prompt)
        self.speaker.assert_not_called()
        endpoint = "/api/learner/speech/" + body["speechToken"]
        self.assertEqual((await call(app,"POST",endpoint))[0], 200)
        self.speaker.assert_called_once_with("चार लाल गाँठें लगाएँ।", "synthetic-test-token", "hi")
        self.assertEqual((await call(app,"POST",endpoint))[0], 404)
        self.provider.reset_mock()
        code, body = await self.step(app, dict(language="en", sourceLanguage="en", instruction=original))
        self.assertEqual((code,body["translation"]), (200, original))
        self.provider.assert_not_called()

    async def test_custom_audio_uses_audio_understanding_and_rejects_unclear_or_oversized_input(self):
        app = self.app()
        fields = dict(language="ta", sourceLanguage="und")
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as wav:
            wav.setparams((1,2,16000,0,"NONE","")); wav.writeframes(b"\x01\x00" * 256000)
        source = buffer.getvalue()
        audio = base64.b64encode(source+b"discard-trailing-metadata").decode()
        self.provider.return_value = dict(intelligible=True,instruction="Tie three knots.",translation="மூன்று முடிச்சுகள் போடவும்.")
        code, body = await self.step(app, dict(fields,audio=audio))
        self.assertEqual((code,body["instruction"]), (200,"Tie three knots."))
        inline = self.provider.call_args.args[0]["contents"][0]["parts"][1]["inlineData"]
        self.assertEqual(base64.b64decode(inline["data"]), source)
        self.provider.return_value = dict(intelligible=False,instruction="",translation="")
        self.assertEqual((await self.step(app, dict(fields,audio=audio)))[1]["detail"]["code"], "unclear_step")
        self.provider.reset_mock()
        for extra in ({"instruction":"  "}, {"url":"https://example.invalid/private"},
                      {"instruction":"private", "audio":audio}, {"audio":"not-base64"},
                      {"instruction":"x"*(coach.MAX_STEP_TEXT+1)}, {"instruction":"x","language":"<html>"}):
            self.assertEqual((await self.step(app,dict(fields,**extra)))[0],422)
        self.assertEqual((await self.step(app,dict(fields,instruction="private"),"https://other.invalid"))[0],403)
        self.provider.assert_not_called()

    async def test_long_coach_answers_remain_speakable(self):
        app = self.app()
        message = "This is a longer instruction. " * 27
        self.provider.return_value = output("answer", reply=message)
        code, payload = await self.post(app)
        self.assertEqual(code,200)
        self.assertIn("speechToken",payload)
        self.assertEqual((await call(app,"POST","/api/learner/speech/"+payload["speechToken"]))[0],200)
        self.assertEqual(self.speaker.call_args.args[0],message.strip())

    def test_all_configured_languages_have_step_and_recovery_narration(self):
        assets = Path(__file__).resolve().parents[1] / "web/assets"
        labels = json.loads((assets/"learner-progress.json").read_text(encoding="utf8"))
        for lang, strings in labels.items():
            for kind in ("finished","first","nothingToUndo","playFirst","reviewReturn","undone","missingVideo","clarify"):
                selection = coach.Narration(lessonId="custom",selected=1,language=lang,kind=kind,
                                            confirmed=0,lastPlayed=None,total=2)
                self.assertEqual(selection.script(assets), strings[kind])
