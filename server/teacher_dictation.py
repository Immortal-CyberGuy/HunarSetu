"""On-device CPU dictation for continuous English and Hindi lessons."""
import math
import os
import re
import threading
import time
from pathlib import Path


class DictationUnavailable(Exception):
    pass


class DictationTimedOut(Exception):
    pass


class TeacherDictation:
    def __init__(self, directory):
        self.path = Path(directory) / "ggml-small-q5_1.bin"
        self._model = None
        # whisper_full mutates the context. Separate requests may share weights only serially.
        self._lock = threading.Lock()

    @property
    def can_recheck(self):
        return self._model is not None and not self._lock.locked()

    def transcribe(self, pcm, language, timeout=None):
        # Caption decoding runs behind the immediately available audio draft. Live command
        # callers supply a tight end-to-end deadline and only use an already warm model.
        budget = timeout if timeout is not None else min(420, 120 + len(pcm) / 32000 * 1.5)
        deadline = time.monotonic() + budget
        if not self.path.is_file():
            raise DictationUnavailable("Teacher dictation model has not been installed.")
        try:
            import numpy as np
            import _pywhispercpp as backend
            from pywhispercpp.model import Model
            if not self._lock.acquire(timeout=min(3, budget)):
                raise DictationTimedOut("The dictation engine is busy.")
            try:
                if time.monotonic() >= deadline:
                    raise DictationTimedOut("The dictation engine is busy.")
                if self._model is None:
                    self._model = Model(str(self.path), n_threads=min(4, os.cpu_count() or 1),
                                        context_params={"use_gpu": False}, no_context=True,
                                        print_progress=False, print_realtime=False,
                                        token_timestamps=True, split_on_word=True, max_len=1,
                                        temperature_inc=0.0, greedy={"best_of": 1})
                    if timeout is None:
                        deadline = time.monotonic() + budget
                audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768.0
                # Short lessons otherwise pay the encoder cost of a full 30-second window.
                context = min(1500, max(256, math.ceil((len(audio) / 16000 + 1.5) * 50 / 32) * 32))
                decoder_language = "" if language == "auto" else language
                segments = self._model.transcribe(audio, language=decoder_language, translate=False,
                                                  audio_ctx=context, extract_probability=True,
                                                  abort_callback=lambda: time.monotonic() >= deadline)
                if time.monotonic() >= deadline:
                    raise DictationTimedOut("The dictation engine reached its time budget.")
                detected = backend.whisper_lang_str(backend.whisper_full_lang_id(self._model._ctx))
            finally:
                self._lock.release()
        except (ImportError, OSError, RuntimeError, ValueError) as exc:
            raise DictationUnavailable("Teacher dictation could not start.") from exc
        duration = len(pcm) / 32000
        words = []
        for segment in segments:
            start = min(duration, max(0, segment.t0 / 100))
            end = min(duration, max(start, segment.t1 / 100))
            tokens = re.findall(r"\S+", segment.text)
            if not tokens:
                continue
            # A decoder may place the last word or punctuation at a zero-duration timestamp.
            if end == start:
                start = max(0, min(start, duration - 0.001))
                end = min(duration, start + 0.001)
            probability = segment.probability if math.isfinite(segment.probability) else 0
            for index, token in enumerate(tokens):
                left = start + (end - start) * index / len(tokens)
                right = start + (end - start) * (index + 1) / len(tokens)
                words.append((token, left, right, probability))
        return words, detected
