"""Immutable lesson snapshots shared by a private link on this app host."""
import asyncio
import base64
import binascii
import hashlib
import json
import os
import re
import secrets
import sqlite3
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse

CLIP_LIMIT = 8 * 1024 * 1024
PACKAGE_LIMIT = 50 * 1024 * 1024
STORAGE_LIMIT = 512 * 1024 * 1024
LESSON_LIMIT = 1024
CHUNK = 128 * 1024
ID_PATTERN = re.compile(r"[A-Za-z0-9_-]{32}")
SAMPLE = re.compile(r"/assets/(?:sample/[1-6]|lessons/hi-plain-weave/[1-4]|lessons/en-paper-dart/[1-6])\.wav")
AUDIO = re.compile(r'audio/[a-z0-9.+-]+(?:[; ][a-z0-9;= .,"+_-]+)?', re.I | re.ASCII)
VIDEO = re.compile(r'video/(?:mp4|webm)(?:;\s*codecs\s*=\s*(?:[a-z0-9.,_+-]+|"[a-z0-9.,_+ -]+"))?', re.I | re.ASCII)


def exact_fields(value, names):
    return isinstance(value, dict) and set(value) == set(names.split())


def check_clip(mime, data, mime_pattern):
    if (not isinstance(mime, str) or len(mime) > 100 or not mime_pattern.fullmatch(mime)
            or not isinstance(data, str) or not 0 < len(data) <= 4 * ((CLIP_LIMIT + 2) // 3)):
        raise ValueError("Invalid clip type or size. Each clip must fit within 8 MiB.")
    try:
        decoded = base64.b64decode(data, validate=True)
    except (ValueError, binascii.Error) as exc:
        raise ValueError("Clip data is not valid base64.") from exc
    if not 0 < len(decoded) <= CLIP_LIMIT:
        raise ValueError("Each clip must contain up to 8 MiB of media.")


def unique_fields(pairs):
    fields = {}
    for key, value in pairs:
        if key in fields:
            raise ValueError("Duplicate fields in lesson JSON.")
        fields[key] = value
    return fields


def validate_package(body):
    try:
        package = json.loads(body, object_pairs_hook=unique_fields)
    except (ValueError, RecursionError) as exc:
        raise ValueError("Invalid lesson JSON.") from exc
    if not exact_fields(package, "format version lesson") or package["format"] != "talim-saathi-practice":
        raise ValueError("Publish a lesson without learner progress or extra fields.")
    if type(package["version"]) is not int or package["version"] not in (1, 2):
        raise ValueError("Unsupported lesson version.")
    lesson = package["lesson"]
    if not exact_fields(lesson, "title language groups"):
        raise ValueError("Invalid lesson fields.")
    if (not isinstance(lesson["title"], str) or not lesson["title"].strip()
            or len(lesson["title"]) > 80 or not isinstance(lesson["language"], str)
            or not re.fullmatch(r"[A-Za-z-]{2,20}", lesson["language"])):
        raise ValueError("Invalid lesson name or language.")
    if not isinstance(lesson["groups"], list) or not 1 <= len(lesson["groups"]) <= 6:
        raise ValueError("Include between one and six groups.")
    for group in lesson["groups"]:
        if not isinstance(group, dict) or not isinstance(group.get("transcript"), str) or len(group["transcript"]) > 1200:
            raise ValueError("Invalid group transcript.")
        extra = " video" if "video" in group else ""
        if exact_fields(group, "sample transcript" + extra):
            if not isinstance(group["sample"], str) or not SAMPLE.fullmatch(group["sample"]):
                raise ValueError("Unknown sample recording.")
        elif exact_fields(group, "mime audio transcript" + extra):
            check_clip(group["mime"], group["audio"], AUDIO)
        else:
            raise ValueError("Each group needs one sample or teacher audio clip.")
        if extra:
            video = group["video"]
            if package["version"] != 2 or not exact_fields(video, "mime data"):
                raise ValueError("Invalid demonstration clip.")
            check_clip(video["mime"], video["data"], VIDEO)


class LessonStore:
    def __init__(self, directory, byte_limit=STORAGE_LIMIT, lesson_limit=LESSON_LIMIT):
        self.path = Path(directory) / "lessons.sqlite3"
        self.byte_limit = byte_limit
        self.lesson_limit = lesson_limit

    def put(self, body):
        validate_package(body)
        digest = hashlib.sha256(body).digest()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self.path, timeout=10)) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS lessons
                       (id TEXT UNIQUE NOT NULL, digest BLOB UNIQUE NOT NULL, body BLOB NOT NULL)""")
            db.execute("BEGIN IMMEDIATE")
            existing = db.execute("SELECT id FROM lessons WHERE digest = ?", (digest,)).fetchone()
            if existing:
                return existing[0]
            count, used = db.execute("SELECT count(*), coalesce(sum(length(body)), 0) FROM lessons").fetchone()
            if count >= self.lesson_limit or used + len(body) > self.byte_limit:
                raise HTTPException(507, "Lesson storage is full. Use the download option.")
            lesson_id = secrets.token_urlsafe(24)
            db.execute("INSERT INTO lessons VALUES (?, ?, ?)", (lesson_id, digest, body))
            return lesson_id

    def locate(self, lesson_id):
        if not ID_PATTERN.fullmatch(lesson_id) or not self.path.is_file():
            return None
        with closing(sqlite3.connect(self.path)) as db:
            row = db.execute("SELECT rowid, length(body) FROM lessons WHERE id = ?", (lesson_id,)).fetchone()
        return row

    def chunks(self, rowid, size):
        # Drop the read transaction before yielding to a slow client so other teachers can publish.
        with closing(sqlite3.connect(self.path, timeout=10, check_same_thread=False)) as db:
            for offset in range(0, size, CHUNK):
                with db.blobopen("lessons", "body", rowid, readonly=True) as blob:
                    blob.seek(offset)
                    chunk = blob.read(CHUNK)
                yield chunk


def lesson_router(directory):
    router = APIRouter()
    if (os.getenv("HUNARSETU_FILE_SHARING_ONLY") or os.getenv("KRAM_FILE_SHARING_ONLY")) == "1":
        @router.post("/api/lessons")
        @router.get("/api/lessons/{lesson_id}")
        async def share_by_file():
            raise HTTPException(503, "Use Workshop to download or import a lesson package on this host.")
        return router
    publish_slots = asyncio.Semaphore(2)
    store = LessonStore(directory)

    @router.post("/api/lessons", status_code=201)
    async def publish(request: Request):
        origin = request.headers.get("origin")
        if origin:
            url = urlsplit(origin)
            if url.scheme not in ("http", "https") or url.netloc != request.headers.get("host"):
                raise HTTPException(403, "Publish from this app.")
        if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "application/json":
            raise HTTPException(415, "Use an application/json lesson package.")
        length = request.headers.get("content-length")
        if length is not None and (not length.isascii() or not length.isdigit() or len(length) > 12):
            raise HTTPException(400, "Invalid Content-Length.")
        if length is not None and int(length) > PACKAGE_LIMIT:
            raise HTTPException(413, "Lesson exceeds 50 MiB.")
        if publish_slots.locked():
            raise HTTPException(503, "Two teachers are uploading. Try again shortly.")
        async with publish_slots:
            body = bytearray()
            try:
                async with asyncio.timeout(120):
                    async for chunk in request.stream():
                        if len(body) + len(chunk) > PACKAGE_LIMIT:
                            raise HTTPException(413, "Lesson exceeds 50 MiB.")
                        body.extend(chunk)
            except TimeoutError as exc:
                raise HTTPException(408, "Upload timed out.") from exc
            try:
                lesson_id = await asyncio.to_thread(store.put, body)
            except ValueError as exc:
                raise HTTPException(422, str(exc)) from exc
            except (sqlite3.Error, OSError) as exc:
                raise HTTPException(503, "Lesson storage unavailable. Use the download option.") from exc
        return {"id": lesson_id}

    @router.get("/api/lessons/{lesson_id}")
    async def download(lesson_id: str):
        try:
            row = await asyncio.to_thread(store.locate, lesson_id)
        except (sqlite3.Error, OSError) as exc:
            raise HTTPException(503, "Lesson storage is temporarily unavailable.") from exc
        if row is None:
            raise HTTPException(404, "Shared lesson was not found on this host.")
        rowid, size = row
        return StreamingResponse(store.chunks(rowid, size), media_type="application/json",
                                 headers={"Content-Length": str(size), "Cache-Control": "private, no-store",
                                          "X-Content-Type-Options": "nosniff"})

    return router
