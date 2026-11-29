"""Verify actual local speech, negation and reconnect inside the running release image."""
import argparse
import asyncio
import json
import wave
from pathlib import Path

from websockets.asyncio.client import connect

from backend_recognition import recognize

FIXTURES = Path(__file__).resolve().parent / "fixtures"


async def check_reused_recognizer(url, cases):
    async with connect(url, proxy=None, open_timeout=20, ping_timeout=90) as client:
        await client.send(json.dumps({"type":"start","language":"en","reportLoading":True,"turnReset":True}))
        deadline = asyncio.get_running_loop().time() + 300
        while True:
            left = deadline - asyncio.get_running_loop().time()
            message = json.loads(await asyncio.wait_for(client.recv(), min(left, 30)))
            if message["type"] != "loading":
                break
        assert message["type"] == "ready" and message["turnReset"]
        session = message["session"]
        for index, (name, expected) in enumerate(cases, start=1):
            with wave.open(str(FIXTURES / name), "rb") as clip:
                assert (clip.getnchannels(), clip.getsampwidth(), clip.getframerate()) == (1,2,16000)
                while frame := clip.readframes(2048):
                    await client.send(frame)
            turn = str(index)
            await client.send(json.dumps({"type":"flush"}))
            await client.send(json.dumps({"type":"reset","turn":turn}))
            finals = []
            while True:
                message = json.loads(await asyncio.wait_for(client.recv(), 30))
                if message["type"] == "listening":
                    assert message["turn"] == turn
                    break
                assert message["type"] == "final" and message["session"] == session
                finals.append(message["text"])
            assert finals == [expected], (name, finals)
        await client.send(json.dumps({"type":"stop"}))
    print("PASS: completion and negation decoded in separate acknowledged turns on one production recognizer.", flush=True)


async def check(url):
    # Use the same service account that will open the teacher model for decoding.
    weights = Path(__file__).resolve().parents[1] / "models" / "ggml-small-q5_1.bin"
    with weights.open("rb") as handle:
        assert handle.read(4) == b"lmgg", "Teacher dictation weights have an invalid header"
    # Stand in for a reviewer leaving before mic authorization finishes.
    async with connect(url, proxy=None, open_timeout=15):
        pass
    cases = [("speech-en-done.wav", "done"), ("speech-en-not-done.wav", "not done")]
    await check_reused_recognizer(url, cases)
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
