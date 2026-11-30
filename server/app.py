"""Single-origin key-free speech service. Command audio stays in memory."""
from __future__ import annotations

import asyncio
import json
import math
import os
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .lesson_drafting import drafting_router
from .learner_coach import learner_router
from .live_coach import live_router
from .tutorial_import import tutorial_router
from .practice_recheck import recheck_router
from .teacher_dictation import TeacherDictation
from .lesson_sharing import lesson_router

ROOT = Path(__file__).resolve().parents[1]
MODEL_NAMES = {"en": "vosk-model-small-en-in-0.4", "hi": "vosk-model-small-hi-0.22"}
SAMPLE_RATE = 16000
MAX_FRAME = 65536
IDLE_SECONDS = 180


class ModelUnavailable(RuntimeError):
    pass


class ModelRegistry:
    """One immutable acoustic model per language, one mutable recognizer per client."""

    def __init__(self, directory: Path):
        self.directory = directory
        self.teacher = TeacherDictation(directory)
        self.loaded: dict[str, Any] = {}
        self.lock = threading.Lock()

    def available(self) -> dict[str, bool]:
        return {
            language: (self.directory / name / "am" / "final.mdl").is_file()
            and (self.directory / name / "conf" / "mfcc.conf").is_file()
            for language, name in MODEL_NAMES.items()
        }

    def recognizer(self, language: str):
        if not self.available().get(language):
            raise ModelUnavailable("Speech model is missing. Install the model and retry.")
        try:
            from vosk import KaldiRecognizer, Model, SetLogLevel

            with self.lock:
                if language not in self.loaded:
                    SetLogLevel(-1)
                    self.loaded[language] = Model(str(self.directory / MODEL_NAMES[language]))
            recognizer = KaldiRecognizer(self.loaded[language], SAMPLE_RATE)
            recognizer.SetWords(True)
            return recognizer
        except (OSError, ImportError, RuntimeError, ValueError) as exc:
            raise ModelUnavailable("Speech service could not open the selected model.") from exc
        except Exception as exc:
            # Vosk uses the base Exception when native acoustic model construction fails.
            raise ModelUnavailable("The selected speech model could not be initialized.") from exc


@dataclass
class SpeechStream:
    recognizer: Any
    session: str
    sequence: int = 0

    def extract(self, raw: str) -> dict | None:
        result = json.loads(raw)
        words = result.get("text", "").strip()
        if not words:
            return None
        self.sequence += 1
        event = {"type": "final", "session": self.session,
                 "id": f"{self.session}-{self.sequence}", "text": words}
        scores = [word.get("conf") for word in result.get("result", [])]
        if scores and all(isinstance(score, (int, float)) and math.isfinite(score)
                          for score in scores):
            event["confidence"] = round(min(scores), 3)
            if len(scores) > 1:
                event["meanConfidence"] = round(sum(scores) / len(scores), 3)
        return event

    def accept(self, samples: bytes) -> dict | None:
        if self.recognizer.AcceptWaveform(samples):
            return self.extract(self.recognizer.Result())
        return None

    def flush(self) -> dict | None:
        event = self.extract(self.recognizer.FinalResult())
        self.recognizer.Reset()
        return event


class ProtocolError(Exception):
    pass


def read_control(raw: str) -> dict:
    if len(raw) > 1024:
        raise ProtocolError("Control message is too large.")
    try:
        event = json.loads(raw)
    except (ValueError, TypeError) as exc:
        raise ProtocolError("Expected a JSON control message.") from exc
    if not isinstance(event, dict):
        raise ProtocolError("Expected a control object.")
    return event


def create_app(registry: ModelRegistry | None = None, lesson_directory: Path | None = None) -> FastAPI:
    registry = registry or ModelRegistry(ROOT / "models")
    app = FastAPI(title="HunarSetu", docs_url=None, redoc_url=None, openapi_url=None)
    shared_dir = lesson_directory or Path(os.getenv("HUNARSETU_LESSON_DIR") or os.getenv("TALIM_LESSON_DIR") or ROOT / ".shared-lessons")
    app.include_router(learner_router(ROOT))
    app.include_router(live_router(ROOT))
    app.include_router(tutorial_router(ROOT))
    app.include_router(lesson_router(shared_dir))
    app.include_router(drafting_router(registry, ModelUnavailable))
    app.include_router(recheck_router(registry))
    slots = asyncio.Semaphore(6)

    @app.get("/healthz")
    async def health():
        return {"status": "ok"}

    @app.get("/readyz")
    async def ready():
        languages = registry.available()
        return JSONResponse({"ready": all(languages.values()), "languages": languages},
                            status_code=200 if all(languages.values()) else 503)

    @app.websocket("/ws/commands")
    async def commands(socket: WebSocket):
        # A browser should only stream to its app's own origin. Native test clients may omit it.
        origin = socket.headers.get("origin")
        if origin:
            parsed = urlsplit(origin)
            if parsed.scheme not in ("http", "https") or parsed.netloc != socket.headers.get("host"):
                await socket.close(code=1008)
                return
        await socket.accept()
        if slots.locked():
            await socket.send_json({"type": "error", "message": "Speech service is busy. Retry soon."})
            await socket.close(code=1013)
            return
        async with slots:
            try:
                first = await asyncio.wait_for(socket.receive(), timeout=10)
                if first["type"] == "websocket.disconnect":
                    return
                if not isinstance(first.get("text"), str):
                    raise ProtocolError("Expected a start message before sending audio.")
                config = read_control(first["text"])
                language = config.get("language")
                if config.get("type") != "start" or language not in ("en", "hi"):
                    raise ProtocolError("Start with language en or hi.")
                # Keep the short connection timeout for a missing host. Opt-in browser
                # clients get progress while a cold local acoustic model is opening.
                progress = None
                if config.get("reportLoading") is True:
                    await socket.send_json({"type": "loading"})
                    async def report_loading():
                        while True:
                            await asyncio.sleep(5)
                            await socket.send_json({"type": "loading"})
                    progress = asyncio.create_task(report_loading())
                try:
                    recognizer = await asyncio.to_thread(registry.recognizer, language)
                finally:
                    if progress is not None:
                        progress.cancel()
                        await asyncio.gather(progress, return_exceptions=True)
                stream = SpeechStream(recognizer, uuid4().hex)
                turn_reset = config.get("turnReset") is True
                ready = {"type": "ready", "session": stream.session,
                         "language": language, "sampleRate": SAMPLE_RATE}
                if turn_reset:
                    ready["turnReset"] = True
                await socket.send_json(ready)
                while True:
                    message = await asyncio.wait_for(socket.receive(), timeout=IDLE_SECONDS)
                    if message["type"] == "websocket.disconnect":
                        return
                    if message.get("bytes") is not None:
                        samples = message["bytes"]
                        if not samples or len(samples) > MAX_FRAME or len(samples) % 2:
                            raise ProtocolError("Expected 16-bit mono PCM frames, up to 64 KiB.")
                        event = await asyncio.to_thread(stream.accept, samples)
                    else:
                        control = read_control(message.get("text", ""))
                        if control.get("type") == "flush":
                            event = await asyncio.to_thread(stream.flush)
                        elif control.get("type") == "reset":
                            turn = control.get("turn")
                            if turn_reset and (not isinstance(turn, str) or not 0 < len(turn) <= 64):
                                raise ProtocolError("A listening reset needs a short turn identifier.")
                            await asyncio.to_thread(recognizer.Reset)
                            if turn_reset:
                                await socket.send_json({"type": "listening", "turn": turn})
                            continue
                        elif control.get("type") == "stop":
                            await socket.close(code=1000)
                            return
                        else:
                            raise ProtocolError("Unknown speech control.")
                    if event:
                        await socket.send_json(event)
            except WebSocketDisconnect:
                return
            except (TimeoutError, ProtocolError, ModelUnavailable) as exc:
                message = str(exc) or "Speech input timed out. Start listening again."
                await socket.send_json({"type": "error", "message": message})
                await socket.close(code=1013 if isinstance(exc, ModelUnavailable) else 1008)

    app.mount("/", StaticFiles(directory=ROOT / "web", html=True, check_dir=False), name="web")
    return app


app = create_app()
