"""Exercise the running recognizer with real PCM fixtures. No microphone or network provider.

Usage: python tests/backend_recognition.py --url ws://127.0.0.1:3000/ws/commands --language en file.wav [...]
"""
import argparse
import asyncio
import json
from pathlib import Path
import wave

from websockets.asyncio.client import connect


async def recognize(url, language, file):
    async with connect(url, proxy=None, open_timeout=20, ping_timeout=90) as client:
        await client.send(json.dumps({"type": "start", "language": language, "reportLoading": True}))
        deadline = asyncio.get_running_loop().time() + 300
        while True:
            remaining = deadline - asyncio.get_running_loop().time()
            ready = json.loads(await asyncio.wait_for(client.recv(), min(60, remaining)))
            if ready.get("type") != "loading":
                break
        if ready["type"] != "ready":
            raise RuntimeError(ready)
        with wave.open(str(file), "rb") as audio:
            if (audio.getnchannels(), audio.getsampwidth(), audio.getframerate()) != (1, 2, 16000):
                raise ValueError(f"Expected 16 kHz mono PCM16 audio in {file}")
            while samples := audio.readframes(2048):
                await client.send(samples)
        await client.send(json.dumps({"type": "flush"}))
        await client.send(json.dumps({"type": "stop"}))
        events = []
        async for raw in client:
            event = json.loads(raw)
            if event["type"] == "final":
                events.append({"text": event["text"], "confidence": event.get("confidence")})
        return {"file": file.name, "language": language, "events": events}


async def main(args):
    for file in args.files:
        print(json.dumps(await recognize(args.url, args.language, file), ensure_ascii=True), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="ws://127.0.0.1:3000/ws/commands")
    parser.add_argument("--language", choices=("en", "hi"), default="en")
    parser.add_argument("files", type=Path, nargs="+")
    asyncio.run(main(parser.parse_args()))
