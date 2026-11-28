import asyncio
import io
import json
import math
import struct
import threading
import unittest
import wave
from array import array

from fastapi import HTTPException

from server.app import ROOT, ModelUnavailable, create_app
from server.teacher_dictation import DictationTimedOut, DictationUnavailable
from server.lesson_drafting import MAX_BODY, RATE, draft_steps, read_recording
from tests.backend_sharing_test import call


def tone(seconds):
    period = b"".join(struct.pack("<h", round(4000 * math.sin(2 * math.pi * n / 80))) for n in range(80))
    frames = round(seconds * RATE)
    return (period * (frames // 80 + 1))[:frames * 2]


def wave_file(pcm, rate=RATE):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(rate)
        handle.writeframes(pcm)
    return buffer.getvalue()


class FixtureModel:
    def __init__(self, words=(), unavailable=False):
        self.words = words
        self.unavailable = unavailable
        self.languages = []
        self.teacher = self

    def transcribe(self, pcm, language):
        raise DictationUnavailable("Test the offline command-model fallback")

    def recognizer(self, language):
        self.languages.append(language)
        if self.unavailable:
            raise ModelUnavailable("Test missing model")
        return self

    def AcceptWaveform(self, chunk):
        return False

    def FinalResult(self):
        return json.dumps({"result": [{"word": word, "start": i * .45, "end": (i + 1) * .45, "conf": .95}
                                      for i, word in enumerate(self.words)]})


class DraftTests(unittest.IsolatedAsyncioTestCase):
    def test_pauses_cover_full_original_even_when_long_lesson_hits_limit(self):
        pcm = (b"\x00\x00" * RATE).join([tone(.9)] * 8)
        model = FixtureModel()
        draft = draft_steps(pcm, "other", model, ModelUnavailable)
        segments = draft["segments"]
        self.assertEqual(draft["method"], "pauses")
        self.assertEqual(len(segments), 6)
        self.assertEqual(segments[0]["start"], 0)
        self.assertEqual(segments[-1]["end"], len(pcm) / (RATE * 2))
        for left, right in zip(segments, segments[1:]):
            self.assertEqual(left["end"], right["start"])
        self.assertTrue(all(segment["transcript"] == "" for segment in segments))
        self.assertTrue(any("six" in warning for warning in draft["warnings"]))
        self.assertEqual(model.languages, [])

    def test_english_and_hindi_step_cues_even_without_a_pause(self):
        for lang, words, expected in [
            ("en", "tie two knots and then take blue".split(), ["tie two knots", "and then take blue"]),
            ("hi", "दो गाँठ लगाओ फिर नीला लो".split(), ["दो गाँठ लगाओ", "फिर नीला लो"])
        ]:
            with self.subTest(lang=lang):
                model = FixtureModel(words)
                result = draft_steps(tone(len(words) * .45), lang, model, ModelUnavailable)
                self.assertEqual(result["method"], "transcript")
                self.assertEqual([item["transcript"] for item in result["segments"]], expected)
                self.assertEqual(model.languages, [lang])

    def test_missing_model_uses_acoustic_steps_and_explains_fallback(self):
        pcm = tone(1) + b"\x00\x00" * RATE + tone(1)
        result = draft_steps(pcm, "hi", FixtureModel(unavailable=True), ModelUnavailable)
        self.assertEqual(len(result["segments"]), 2)
        self.assertEqual(result["segments"][0]["end"], 1.5)
        self.assertEqual(result["method"], "pauses")
        self.assertIn("unavailable", result["warnings"][0])

    def test_whisper_auto_returns_detected_language_and_intact_captions(self):
        model = FixtureModel()
        def transcribe(pcm, language):
            self.assertEqual(language, "auto")
            return [("Tie", .1, .3, .95), ("two.", .3, .5, .99),
                    ("Then", 1.15, 1.35, .99), ("pause.", 1.35, 1.7, .98)], "en"
        model.transcribe = transcribe
        result = draft_steps(tone(2), "auto", model, ModelUnavailable)
        self.assertEqual(result["engine"], "whisper")
        self.assertEqual(result["language"], "en")
        self.assertEqual([step["transcript"] for step in result["segments"]], ["Tie two.", "Then pause."])
        self.assertEqual(model.languages, [])

    def test_busy_dictation_returns_audio_steps_without_starting_more_inference(self):
        model = FixtureModel()
        def busy(pcm, language):
            raise DictationTimedOut("busy")
        model.transcribe = busy
        result = draft_steps(tone(1), "auto", model, ModelUnavailable)
        self.assertEqual(result["engine"], "pauses")
        self.assertEqual(result["language"], "und")
        self.assertEqual(model.languages, [])
        self.assertIn("busy", result["warnings"][0])

    def test_bundled_continuous_teacher_recording_forms_three_steps(self):
        path = ROOT / "web/assets/lesson-example.wav"
        with wave.open(str(path), "rb") as handle:
            rate = handle.getframerate()
            samples = array("h")
            samples.frombytes(handle.readframes(handle.getnframes()))
        normalized = array("h", (samples[n * rate // RATE] for n in range(len(samples) * RATE // rate)))
        result = draft_steps(normalized.tobytes(), "other", None, ModelUnavailable)
        self.assertEqual(len(result["segments"]), 3)
        self.assertAlmostEqual(result["segments"][0]["end"], 1.9, delta=.18)
        self.assertAlmostEqual(result["segments"][1]["end"], 4.9, delta=.18)
        self.assertAlmostEqual(result["segments"][-1]["end"], len(normalized) / RATE)

    def test_natural_short_pauses_and_spoken_lists_become_multiple_steps(self):
        pcm = tone(1) + bytes(round(.43 * RATE) * 2) + tone(1) + bytes(round(.51 * RATE) * 2) + tone(1)
        paused = draft_steps(pcm, "other", FixtureModel(), ModelUnavailable)
        self.assertEqual(len(paused["segments"]), 3)
        words = "two red knots three cream knots two blue knots".split()
        spoken = draft_steps(tone(len(words) * .45), "en", FixtureModel(words), ModelUnavailable)
        self.assertEqual([s["transcript"] for s in spoken["segments"]],
                         ["two red knots", "three cream knots", "two blue knots"])

    def test_next_used_as_an_adjective_keeps_one_step(self):
        words = "tie the next knot".split()
        result = draft_steps(tone(2), "en", FixtureModel(words), ModelUnavailable)
        self.assertEqual([s["transcript"] for s in result["segments"]], ["tie the next knot"])

    async def test_endpoint_rejects_silence_and_accepts_two_streamed_parts(self):
        app = create_app(FixtureModel())
        headers = [(b"content-type", b"audio/wav")]
        code, _ = await call(app, "POST", "/api/lesson-draft", [wave_file(bytes(RATE * 2))], headers)
        self.assertEqual(code, 422)
        recording = wave_file(tone(1))
        code, body = await call(app, "POST", "/api/lesson-draft", [recording[:200], recording[200:]], headers)
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(body)["segments"], [{"start": 0, "end": 1, "transcript": ""}])
        for extra, code in [([(b"content-length", str(MAX_BODY + 1).encode())], 413),
                            ([(b"origin", b"https://unrelated.invalid")], 403)]:
            status, _ = await call(app, "POST", "/api/lesson-draft", [recording], headers + extra)
            self.assertEqual(status, code)
        status, _ = await call(app, "POST", "/api/lesson-draft", [recording], [])
        self.assertEqual(status, 415)

    async def test_pause_review_runs_while_both_caption_slots_are_busy(self):
        model = FixtureModel()
        waiting = threading.Barrier(3)
        release = threading.Event()
        def transcribe(pcm, language):
            waiting.wait(timeout=10)
            release.wait(timeout=10)
            return [], "en"
        model.transcribe = transcribe
        app = create_app(model)
        recording = wave_file(tone(.5))
        headers = [(b"content-type", b"audio/wav")]
        async def with_language(language):
            async def routed(scope, receive, send):
                await app({**scope, "query_string": b"language=" + language}, receive, send)
            return await call(routed, "POST", "/api/lesson-draft", [recording], headers)
        sessions = [asyncio.create_task(with_language(b"en")) for _ in range(2)]
        try:
            await asyncio.to_thread(waiting.wait, 10)
            code, body = await with_language(b"other")
            self.assertEqual(code, 200)
            self.assertEqual(json.loads(body)["engine"], "pauses")
        finally:
            release.set()
            await asyncio.gather(*sessions)

    def test_corrupt_wrong_rate_truncated_and_oversized_audio(self):
        valid = wave_file(tone(1))
        dangling = bytearray(valid)
        struct.pack_into("<I", dangling, 40, RATE * 2 * 181)
        for recording, expected in [(b"no WAV here", 415), (wave_file(tone(1), 22050), 415),
                                    (valid[:-1000], 422), (dangling, 413), (wave_file(tone(.1)), 422)]:
            with self.assertRaises(HTTPException) as caught:
                read_recording(recording)
            self.assertEqual(caught.exception.status_code, expected)


if __name__ == "__main__":
    unittest.main()
