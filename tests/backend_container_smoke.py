"""Verify actual local speech, negation and reconnect inside the running release image."""
import argparse
import asyncio
import json
from pathlib import Path

from websockets.asyncio.client import connect

from backend_recognition import recognize

FIXTURES = Path(__file__).resolve().parent / "fixtures"


async def check(url):
    # Stand in for a reviewer leaving before mic authorization finishes.
    async with connect(url, proxy=None, open_timeout=15):
        pass
    cases = [("speech-en-done.wav", "done"), ("speech-en-not-done.wav", "not done")]
    for filename, expected in cases:
        result = await asyncio.wait_for(recognize(url, "en", FIXTURES / filename), 90)
        events = result["events"]
        if len(events) != 1 or events[0]["text"] != expected:
            raise AssertionError(f"Expected exactly {expected!r} from {filename}, got {events!r}")
        confidence = events[0].get("confidence")
        if expected == "done" and (confidence is None or confidence < 0.72):
            raise AssertionError(f"Completion is insufficiently clear: {confidence!r}")
        print(json.dumps({"expected": expected, **result}), flush=True)
    print("PASS: disconnect, reconnect, spoken completion and negation retained.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="ws://127.0.0.1:8000/ws/commands")
    asyncio.run(check(parser.parse_args().url))
