import io
import json
import unittest
import wave
from types import SimpleNamespace
from unittest.mock import Mock

from server.app import create_app
from server.teacher_dictation import DictationTimedOut
from tests.backend_sharing_test import call

def sample():
    out = io.BytesIO()
    with wave.open(out, "wb") as clip:
        clip.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        clip.writeframes(b"\x10\x00" * 8000)
    return out.getvalue()

class RecheckTests(unittest.IsolatedAsyncioTestCase):
    async def post(self, teacher, body):
        return await call(create_app(SimpleNamespace(teacher=teacher)), "POST", "/api/practice-recheck",
                          [body], [(b"content-type", b"audio/wav")])

    async def test_warm_recheck_returns_words_and_has_an_inference_budget(self):
        teacher = Mock(can_recheck=True)
        teacher.transcribe.return_value = ([("repeat", 0, .5, .92)], "en")
        status, body = await self.post(teacher, sample())
        self.assertEqual((status, json.loads(body)), (200, {"text":"repeat"}))
        self.assertEqual(teacher.transcribe.call_args.kwargs, {"timeout":5})

    async def test_cold_or_timed_out_model_defers_to_ordinary_clarification(self):
        teacher = Mock(can_recheck=False)
        self.assertEqual(json.loads((await self.post(teacher, sample()))[1]), {"text":""})
        teacher.transcribe.assert_not_called()
        teacher.can_recheck = True
        teacher.transcribe.side_effect = DictationTimedOut()
        self.assertEqual(json.loads((await self.post(teacher, sample()))[1]), {"text":""})

    async def test_long_audio_never_reaches_the_recognizer(self):
        teacher=Mock(can_recheck=True)
        self.assertEqual((await self.post(teacher, b"x"*256045))[0], 413)
        teacher.transcribe.assert_not_called()
