"""Offer a brief second hearing for low-confidence practice speech when dictation is warm."""
import asyncio
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Request
from starlette.requests import ClientDisconnect

from .lesson_drafting import read_recording
from .teacher_dictation import DictationUnavailable, DictationTimedOut

LIMIT = 44 + 8 * 32000

def recheck_router(registry):
    router = APIRouter()
    available = asyncio.Semaphore(1)

    @router.post("/api/practice-recheck")
    async def recheck(request: Request):
        origin = request.headers.get("origin")
        if origin:
            uri = urlsplit(origin)
            if uri.scheme not in ("http", "https") or uri.netloc != request.headers.get("host"):
                raise HTTPException(403, "Use your practice studio to check an utterance.")
        if request.headers.get("content-type", "").split(";")[0].strip().lower() != "audio/wav":
            raise HTTPException(415, "Expected a short practice WAV.")
        teacher = getattr(registry, "teacher", None)
        if not teacher or not teacher.can_recheck or available.locked():
            return {"text": ""}
        async with available:
            body = bytearray()
            try:
                async with asyncio.timeout(2):
                    async for part in request.stream():
                        if len(body) + len(part) > LIMIT:
                            raise HTTPException(413, "A practice utterance can be at most eight seconds.")
                        body.extend(part)
            except (TimeoutError, ClientDisconnect) as error:
                raise HTTPException(408, "The utterance was interrupted.") from error
            pcm = read_recording(body)
            try:
                words, _language = await asyncio.to_thread(teacher.transcribe, pcm, "auto", timeout=5)
            except (DictationUnavailable, DictationTimedOut):
                return {"text": ""}
            return {"text": " ".join(word[0] for word in words)[:300]}

    return router
