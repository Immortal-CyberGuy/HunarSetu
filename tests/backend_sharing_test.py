"""Sharing tests use a temporary host directory and two independent app instances."""
import asyncio
import base64
import copy
import json
import re
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from server.app import create_app
from server import lesson_sharing as sharing


def media(value=b"recording"):
    return base64.b64encode(value).decode("ascii")


def package():
    return {"format": "talim-saathi-practice", "version": 2, "lesson": {
        "title": "Teacher test", "language": "ks", "groups": [
            {"sample": "/assets/sample/2.wav", "transcript": "sample"},
            {"audio": media(), "mime": "audio/webm;codecs=opus", "transcript": "",
             "video": {"mime": "video/webm;codecs=vp8,opus", "data": media(b"demonstration")}}
        ]}}


async def call(app, method, path, chunks=(), headers=()):
    incoming = asyncio.Queue()
    for i, part in enumerate(chunks or [b""]):
        incoming.put_nowait({"type": "http.request", "body": part, "more_body": i + 1 < len(chunks)})
    messages = []

    async def send(message):
        messages.append(message)

    scope = {"type": "http", "http_version": "1.1", "method": method, "path": path,
             "scheme": "http", "query_string": b"", "headers": [(b"host", b"localhost"), *headers],
             "asgi": {"version": "3.0", "spec_version": "2.4"}, "root_path": "",
             "client": ("localhost", 9000), "server": ("localhost", 80)}
    # This guard detects hung ASGI calls. A busy CPU may delay the thread that closes SQLite.
    await asyncio.wait_for(app(scope, incoming.get, send), 15)
    body = b"".join(event.get("body", b"") for event in messages if event["type"] == "http.response.body")
    return messages[0]["status"], body


class PublishedLessonTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.directory = Path(tmp.name)
        self.app = create_app(lesson_directory=self.directory)
        self.json_header = [(b"content-type", b"application/json")]

    async def publish(self, pkg):
        return await call(self.app, "POST", "/api/lessons", [json.dumps(pkg).encode()], self.json_header)

    async def test_file_transfer_host_never_creates_temporary_share_links(self):
        with patch.dict("os.environ", {"KRAM_FILE_SHARING_ONLY": "1"}):
            app = create_app(lesson_directory=self.directory)
        for method, url in (("POST", "/api/lessons"), ("GET", "/api/lessons/unknown")):
            status, body = await call(app, method, url)
            self.assertEqual(status, 503)
            self.assertIn("lesson package", json.loads(body)["detail"])
        self.assertFalse((self.directory / "lessons.sqlite3").exists())

    async def test_teacher_to_learner_after_restart_with_video(self):
        pkg = package()
        status, body = await self.publish(pkg)
        self.assertEqual(status, 201)
        share_id = json.loads(body)["id"]
        self.assertRegex(share_id, r"^[A-Za-z0-9_-]{32}$")
        self.assertEqual(await self.publish(pkg), (201, body))
        restarted = create_app(lesson_directory=self.directory)
        status, snapshot = await call(restarted, "GET", "/api/lessons/" + share_id)
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(snapshot), pkg)
        pkg["lesson"]["title"] = "Revision two"
        _, new = await self.publish(pkg)
        self.assertNotEqual(new, body)
        self.assertEqual(await call(restarted, "GET", "/api/lessons/" + share_id), (200, snapshot))

    async def test_legacy_audio_and_large_stream(self):
        pkg = package()
        pkg["version"] = 1
        group = pkg["lesson"]["groups"][1]
        del group["video"]
        group["audio"] = media(b"x" * sharing.CHUNK * 2)
        data = json.dumps(pkg).encode()
        code, result = await call(self.app, "POST", "/api/lessons", [data[:900], data[900:]], self.json_header)
        self.assertEqual(code, 201)
        self.assertEqual(await call(self.app, "GET", "/api/lessons/" + json.loads(result)["id"]), (200, data))

    async def test_reject_private_data_and_invalid_media(self):
        original = package()
        changes = [((), "version", 1), ((), "attempt", {}), (("lesson",), "learner", "private"),
                   (("lesson", "groups", 0), "sample", "https://example.test/track.wav"),
                   (("lesson", "groups", 1), "mime", "text/html"),
                   (("lesson", "groups", 1, "video"), "mime", "text/html"),
                   (("lesson", "groups", 1, "video"), "mime", "video/mp4;foo=unknown"),
                   (("lesson", "groups", 1, "video"), "data", "??"),
                   (("lesson", "groups", 1, "video"), "author", "unshared"),
                   (("lesson", "groups", 0), "video", {"mime": "video/mp4", "data": ""})]
        for path, key, value in changes:
            with self.subTest(field=key, value=value):
                pkg = copy.deepcopy(original)
                obj = pkg
                for part in path:
                    obj = obj[part]
                obj[key] = value
                self.assertEqual((await self.publish(pkg))[0], 422)
        raw = json.dumps(original).replace('"version":', '"version": "private", "version":').encode()
        self.assertEqual((await call(self.app, "POST", "/api/lessons", [raw], self.json_header))[0], 422)
        self.assertEqual(list(self.directory.iterdir()), [])

    async def test_declared_and_chunked_limit_origin_and_type(self):
        path = "/api/lessons"
        self.assertEqual((await call(self.app, "POST", path, [b"{}"]))[0], 415)
        origin = self.json_header + [(b"origin", b"https://example.test")]
        self.assertEqual((await call(self.app, "POST", path, [b"{}"], origin))[0], 403)
        declared = self.json_header + [(b"content-length", str(sharing.PACKAGE_LIMIT + 1).encode())]
        self.assertEqual((await call(self.app, "POST", path, [b"{"], declared))[0], 413)
        with patch.object(sharing, "PACKAGE_LIMIT", 16):
            self.assertEqual((await call(self.app, "POST", path, [b"x"*12, b"x"*9], self.json_header))[0], 413)
        with patch.object(sharing, "CLIP_LIMIT", 2):
            self.assertEqual((await self.publish(package()))[0], 422)
        for lesson_id in ("unknown", "X"*32):
            self.assertEqual((await call(self.app, "GET", path + "/" + lesson_id))[0], 404)

    async def test_atomic_quota_under_concurrent_publishes(self):
        store = sharing.LessonStore(self.directory, lesson_limit=1)
        payload = package()
        data = json.dumps(payload).encode()
        payload["lesson"]["title"] = "Other"
        other = json.dumps(payload).encode()

        def publish_with_quota(body):
            try:
                return store.put(body)
            except HTTPException as exc:
                return exc.status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(publish_with_quota, (data, other)))
        self.assertEqual(results.count(507), 1)
        self.assertEqual(len([x for x in results if isinstance(x, str) and re.fullmatch(sharing.ID_PATTERN, x)]), 1)
        with self.assertRaises(HTTPException) as full:
            sharing.LessonStore(self.directory / "separate", byte_limit=len(data) - 1).put(data)
        self.assertEqual(full.exception.status_code, 507)
