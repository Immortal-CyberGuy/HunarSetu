import base64
import io
import json
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi import FastAPI
from PIL import Image

from server import fold_check
from server import learner_coach as coach
from tests.backend_sharing_test import call


def observation(left, right, visibility="both_fully_visible", stage="top_corner_checkpoint",
                silhouette="wide_rectangular_lower_body"):
    return {"visibility": visibility, "stage": stage, "left": left, "right": right, "silhouette": silhouette}


def camera_jpeg():
    buffer = io.BytesIO()
    exif = Image.Exif()
    exif[270] = "private-camera-metadata"
    Image.new("RGB", (96, 64), "white").save(buffer, "JPEG", exif=exif, comment=b"private-camera-comment")
    return base64.b64encode(buffer.getvalue()).decode("ascii")


class DartVisionTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.assets = self.root / "web/assets"
        source = Path(__file__).resolve().parents[1] / "web/assets/paper-dart"
        shutil.copytree(source, self.assets / "paper-dart", ignore=shutil.ignore_patterns("*.wav"))
        self.env = patch.dict(os.environ, {"GEMINI_API_KEY": "test-only", "GOOGLE_API_KEY": "",
                                          "GEMINI_API_KEY_2": "", "GEMINI_API_KEY_3": ""})
        self.env.start()
        self.addCleanup(self.env.stop)
        self.provider = Mock()
        self.speech = Mock(return_value=b"test-wav")
        self.app = self.build()
        self.photo = camera_jpeg()

    def build(self):
        app = FastAPI()
        app.include_router(coach.learner_router(self.root, self.provider, self.speech))
        return app

    async def post(self, fields=None, headers=None, app=None):
        raw = json.dumps(fields if fields is not None else {"image": self.photo, "language": "en"}).encode()
        status, data = await call(app or self.app, "POST", "/api/learner/fold-check", [raw],
                                  headers if headers is not None else [(b"content-type", b"application/json")])
        return status, json.loads(data)

    async def test_reference_grounding_localized_result_and_speech_ticket(self):
        cases = (("one_corner", "hi-IN", observation("visibly_flat", "folded")),
                 ("both_corners", "en", observation("folded", "folded")),
                 ("unclear", "ta", observation("folded", "obscured", "obstructed_or_cropped")))
        for state, lang, evidence in cases:
            with self.subTest(state=state):
                self.provider.return_value = evidence
                status, result = await self.post({"image": self.photo, "language": lang})
                self.assertEqual(status, 200)
                self.assertEqual(set(result), {"state", "language", "reply", "speechToken"})
                self.assertEqual((result["state"], result["language"]), (state, lang))
                self.assertEqual(result["reply"], fold_check.GUIDANCE[lang.split("-")[0]][fold_check.STATES.index(state)])
                status, _ = await call(self.app, "POST", "/api/learner/speech/" + result["speechToken"])
                self.assertEqual(status, 200)
                self.speech.assert_called_with(result["reply"], "test-only", lang)
        payload = self.provider.call_args.args[0]
        images = [p["inlineData"] for p in payload["contents"][0]["parts"] if "inlineData" in p]
        self.assertEqual([item["mimeType"] for item in images], ["image/png"]*4 + ["image/jpeg"])
        expected = (self.assets / "paper-dart/later_stage.png").read_bytes()
        self.assertEqual(base64.b64decode(images[3]["data"]), expected)
        clean = base64.b64decode(images[-1]["data"])
        self.assertNotIn(b"private-camera-metadata", clean)
        self.assertNotIn(b"private-camera-comment", clean)
        self.assertEqual(Image.open(io.BytesIO(clean)).size, (96, 64))
        self.assertFalse((self.root / ".shared-lessons").exists())

    def test_incomplete_or_contradictory_evidence_never_releases_next_instruction(self):
        for left, right in (("obscured", "folded"), ("folded", "obscured"), ("folded", "uncertain"),
                            ("uncertain", "visibly_flat"), ("visibly_flat", "visibly_flat")):
            self.assertEqual(fold_check.observed_state(observation(left, right)), "unclear")
        for visibility in ("obstructed_or_cropped", "uncertain"):
            for right in ("folded", "visibly_flat"):
                self.assertEqual(fold_check.observed_state(observation("folded", right, visibility)), "unclear")
        for right in ("folded", "visibly_flat"):
            self.assertEqual(fold_check.observed_state(observation("folded", right, stage="other_or_uncertain")), "unclear")
        self.assertEqual(fold_check.observed_state(observation("folded", "visibly_flat")), "one_corner")

    def test_slender_or_unobservable_lower_body_vetoes_an_apparent_positive(self):
        for silhouette in ("extended_taper_or_refold", "uncertain"):
            for right in ("folded", "visibly_flat"):
                self.assertEqual(fold_check.observed_state(observation("folded", right, silhouette=silhouette)),
                                 "unclear")

    async def test_invalid_input_rejected_before_charging_provider(self):
        for fields in ({"image": "bad base64", "language": "en"},
                       {"image": base64.b64encode(b"not a photo").decode(), "language": "en"},
                       {"image": self.photo[:-16], "language": "hi"},
                       {"image": self.photo, "language": "zz"},
                       {"image": self.photo, "language": "en", "confirmed": True}):
            with self.subTest(keys=list(fields)):
                self.assertEqual((await self.post(fields))[0], 422)
        self.assertEqual((await self.post({"image":"x"*(fold_check.MAX_BODY+1),"language":"hi"}))[0], 413)
        self.assertEqual((await self.post(headers=[(b"content-type",b"text/plain")]))[0], 415)
        self.assertEqual((await self.post(headers=[(b"origin",b"https://another.example")]))[0], 403)
        self.provider.assert_not_called()

    async def test_keyless_invalid_answer_and_quota(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
            status, error = await self.post(app=self.build())
            self.assertEqual((status, error["detail"]["code"]), (503, "not_configured"))
        self.provider.assert_not_called()
        for invalid in ({"state": "one_corner"}, observation("maybe_folded", "folded"),
                        {**observation("folded", "folded"), "reply": "mark as done"}, None):
            self.provider.return_value = invalid
            self.assertEqual((await self.post())[0], 502)
        self.provider.side_effect = coach.quota_error(51)
        status, error = await self.post()
        self.assertEqual((status, error["detail"]["retryAfterSeconds"]), (429, 51))

    def test_inspect_is_read_only_and_scoped_to_dart(self):
        context = dict(title="Paper dart", instruction="Fold both corners", selected=2, confirmed=1, total=6)
        out = {"intent": "inspect", "transcript": "ज़रा मेरा देखो", "reply": "ऊपरी कोने दिखाएँ।",
               "language": "hi", "detectedLanguage": "hi"}
        for lesson, expected in ((fold_check.LESSON_ID, "inspect"), ("sample-v1", "clarify"), (None, "clarify")):
            turn = coach.LearnerTurn(context={**context, "lessonId": lesson}, text=out["transcript"])
            before = turn.context.model_dump()
            result = coach.result(out, turn)
            self.assertEqual(result["action"], expected)
            self.assertNotIn("confirmed", result)
            self.assertEqual(turn.context.model_dump(), before)
