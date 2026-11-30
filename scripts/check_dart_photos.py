"""Check the live HunarSetu fold classifier with six deliberately selected JPEGs.

Place one_corner_1.jpg, one_corner_2.jpg, both_corners_1.jpg,
both_corners_2.jpg, unclear_1.jpg and unclear_2.jpg in a local directory.
This opt-in check sends those photos to the configured Gemini service via HunarSetu.
Use work-surface photos that you have permission to share.
"""
import argparse
import base64
import json
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


STATES = ("one_corner", "both_corners", "unclear")
MAX_JPEG_BYTES = 768 * 1024


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--url", default="http://127.0.0.1:3000")
    parser.add_argument("--language", default="en")
    args = parser.parse_args()
    host = args.url.rstrip("/")
    address = urlsplit(host)
    if address.scheme not in {"http", "https"} or address.hostname not in {"localhost", "127.0.0.1", "::1"} or address.path or address.query or address.fragment or address.username:
        parser.error("Use the root URL of your local HunarSetu server.")
    photos = []
    for state in STATES:
        for take in (1, 2):
            filename = args.directory / f"{state}_{take}.jpg"
            try:
                data = filename.read_bytes()
            except OSError as error:
                parser.error(str(error))
            if len(data) > MAX_JPEG_BYTES:
                parser.error(f"{filename.name} exceeds the 768 KiB photo limit. Resize the image first.")
            if not data.startswith(b"\xff\xd8") or not data.endswith(b"\xff\xd9"):
                parser.error(f"{filename.name} must be a JPEG.")
            photos.append((state, filename.name, data))

    correct = 0
    for expected, name, data in photos:
        body = {"image": base64.b64encode(data).decode("ascii"), "language": args.language}
        request = Request(host + "/api/learner/fold-check",
                          data=json.dumps(body).encode(),
                          headers={"Content-Type": "application/json", "Origin": host})
        try:
            with urlopen(request, timeout=80) as response:
                result = json.load(response)
        except HTTPError as error:
            try:
                detail = json.load(error).get("detail", {})
                reason = detail.get("code", "request_failed") if isinstance(detail, dict) else "request_failed"
            except (ValueError, AttributeError):
                reason = "request_failed"
            print(f"{name}: service returned HTTP {error.code} ({reason}); stopped.", file=sys.stderr)
            return 2
        except (URLError, TimeoutError, ValueError) as error:
            print(f"{name}: service unavailable or invalid response ({type(error).__name__}).", file=sys.stderr)
            return 2
        state = result.get("state")
        passed = state == expected and bool(result.get("reply", "").strip())
        correct += int(passed)
        print(f"{name}: expected {expected}, received {state} ({'PASS' if passed else 'FAIL'})")
    print(f"{correct}/{len(photos)} correct with a written response.")
    return 0 if correct == len(photos) else 1


if __name__ == "__main__":
    sys.exit(main())
