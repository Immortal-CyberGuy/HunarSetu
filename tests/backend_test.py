"""Backend boundary tests; run python -m unittest discover -s tests -p backend_test.py."""
import json
import tempfile
import unittest
from pathlib import Path

from server.app import ModelRegistry, ModelUnavailable, ProtocolError, SpeechStream, read_control


class Recognizer:
    def __init__(self):
        self.resets = 0

    def AcceptWaveform(self, samples):
        return samples == b"end"

    def Result(self):
        return json.dumps({"text": "go back", "result": [{"conf": 1}, {"conf": 0.78}]})

    def FinalResult(self):
        return json.dumps({"text": ""})

    def Reset(self):
        self.resets += 1


class SpeechTests(unittest.TestCase):
    def test_boundaries_and_monotonic_event_id(self):
        recognizer = Recognizer()
        stream = SpeechStream(recognizer, "session")
        self.assertIsNone(stream.accept(b"chunk"))
        self.assertEqual(stream.accept(b"end"), {
            "type": "final", "session": "session", "id": "session-1",
            "text": "go back", "confidence": 0.78, "meanConfidence": 0.89})
        self.assertIsNone(stream.flush())
        self.assertEqual(recognizer.resets, 1)
        self.assertEqual(stream.accept(b"end")["id"], "session-2")

    def test_unrecognized_audio_never_creates_a_command(self):
        stream = SpeechStream(Recognizer(), "session")
        for raw in ('{}', '{"text": ""}', '{"text":"   "}'):
            self.assertIsNone(stream.extract(raw))
        self.assertEqual(stream.sequence, 0)

    def test_confidence_is_optional(self):
        stream = SpeechStream(Recognizer(), "session")
        self.assertNotIn("confidence", stream.extract('{"text": "done"}'))

    def test_missing_model_leaves_registry_observable(self):
        with tempfile.TemporaryDirectory() as folder:
            registry = ModelRegistry(Path(folder))
            self.assertEqual(registry.available(), {"hi": False, "en": False})
            with self.assertRaises(ModelUnavailable):
                registry.recognizer("en")

    def test_invalid_controls(self):
        for raw in ("", "bad", "null", "[]", "0", "x" * 1025):
            with self.subTest(raw=raw[:8]), self.assertRaises(ProtocolError):
                read_control(raw)
        self.assertEqual(read_control('{"type":"flush"}'), {"type":"flush"})


if __name__ == "__main__":
    unittest.main()
