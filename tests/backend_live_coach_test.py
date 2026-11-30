import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi import FastAPI, HTTPException

from server import live_coach as live
from tests.backend_sharing_test import call


def fields():
    return {"context": {"lessonId": "paper-dart-v1", "title": "Paper dart", "steps": ["Fold once.", "Check both corners."],
                        "selected": 1, "confirmed": 0, "language": "en", "sources": [{"start": 4, "evidence": "Fold in half."}, None]}}


class LiveTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.root = Path(temporary.name)
        self.addCleanup(temporary.cleanup)
        env = patch.dict(os.environ, {"GEMINI_API_KEY": "", "GOOGLE_API_KEY": "", "GEMINI_API_KEY_2": "", "GEMINI_API_KEY_3": "",
                                      "HUNARSETU_GEMINI_LIVE_MODEL": "", "KRAM_GEMINI_LIVE_MODEL": ""})
        env.start()
        self.addCleanup(env.stop)
        self.issue = Mock(return_value={"token": "auth_tokens/test-credential", "model": "models/gemini-test", "socket": live.LIVE_SOCKET})

    def app(self, key=True):
        if key:
            (self.root / ".env").write_text("GEMINI_API_KEY=private-test-only\nKRAM_GEMINI_LIVE_MODEL=gemini-test\n")
        app = FastAPI()
        app.include_router(live.live_router(self.root, self.issue))
        return app

    async def post(self, app, data, extra=()):
        status, raw = await call(app, "POST", "/api/learner/live/token", [json.dumps(data).encode()],
                                 [(b"content-type", b"application/json"), *extra])
        return status, json.loads(raw)

    async def test_missing_key_and_invalid_checkpoint_preserve_session(self):
        status, data = await self.post(self.app(False), fields())
        self.assertEqual((status, data["detail"]["code"]), (503, "not_configured"))
        request = fields()
        request["context"]["selected"] = 4
        status, _ = await self.post(self.app(), request)
        self.assertEqual(status, 422)
        status, _ = await self.post(self.app(), fields(), [(b"origin", b"https://stranger.invalid")])
        self.assertEqual(status, 403)
        self.issue.assert_not_called()

    async def test_token_returns_single_use_credential_and_scoped_context(self):
        status, data = await self.post(self.app(), fields())
        self.assertEqual(status, 200)
        self.assertNotIn("private-test", json.dumps(data))
        self.assertEqual(data["token"], "auth_tokens/test-credential")
        key, model, parsed = self.issue.call_args.args
        self.assertEqual(model, "gemini-test")
        self.assertEqual(parsed.context.selected, 1)
        config = live.setup(model, parsed)
        self.assertIn("Fold in half.", config["systemInstruction"]["parts"][0]["text"])
        self.assertEqual(config["generationConfig"]["responseModalities"], ["AUDIO"])
        self.assertIn("outputAudioTranscription", config)
        self.assertIn("inputAudioTranscription", config)
        self.assertIn("sessionResumption", config)
        self.assertTrue(config["tools"])

    def test_auto_follows_speech_and_fixed_language_survives_an_english_lesson(self):
        for language, instruction in (("auto","Match the language the learner speaks"),("hi","Use language code hi")):
            values=fields()
            values["context"]["language"]=language
            config=live.setup("gemini-test",live.SessionRequest.model_validate(values))
            self.assertIn(instruction,config["systemInstruction"]["parts"][0]["text"])

    async def test_quota_is_scoped_and_not_retried_until_reset(self):
        self.issue.side_effect = HTTPException(429, {"code": "provider_busy"}, headers={"Retry-After":"85"})
        app = self.app()
        for _ in range(2):
            status, _ = await self.post(app, fields())
            self.assertEqual(status, 429)
        self.assertEqual(self.issue.call_count, 1)
        status, status_body = await call(app, "GET", "/api/learner/live", [], [])
        self.assertEqual(status, 200)
        self.assertGreaterEqual(json.loads(status_body)["retryAfterSeconds"], 84)

    def test_mint_pins_a_single_use_model_and_never_returns_permanent_key(self):
        response = Mock()
        response.read.return_value = json.dumps({"name": "auth_tokens/test-ephemeral"}).encode()
        wrapper = Mock()
        wrapper.__enter__ = Mock(return_value=response)
        wrapper.__exit__ = Mock(return_value=False)
        with patch.object(live, "urlopen", return_value=wrapper) as fetch:
            result = live.mint("private-test", "gemini-test", live.SessionRequest.model_validate(fields()))
        request = fetch.call_args.args[0]
        body = json.loads(request.data)
        self.assertEqual(body["uses"], 1)
        self.assertGreater(body["expireTime"], body["newSessionExpireTime"])
        self.assertEqual(body["bidiGenerateContentSetup"]["model"], "models/gemini-test")
        self.assertNotIn("private-test", str(result))
