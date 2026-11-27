"""Replay measured PCM at wall-clock rate and time decoder response after the final voiced block."""
import argparse
import asyncio
import json
import platform
import statistics
import time
import wave
from array import array
from pathlib import Path
from websockets.asyncio.client import connect

ROOT=Path(__file__).resolve().parents[1]

async def measure(base, filename, expected):
    with wave.open(str(ROOT/"tests"/"fixtures"/filename), "rb") as wav:
        assert (wav.getframerate(),wav.getnchannels(),wav.getsampwidth())==(16000,1,2)
        data=wav.readframes(wav.getnframes())
    chunks=[data[n:n+640].ljust(640,b"\0") for n in range(0,len(data),640)]
    final_voice=max(i for i,c in enumerate(chunks) if max(map(abs,array('h',c)))>=300)
    async with connect(base,proxy=None) as ws:
        await ws.send(json.dumps({"type":"start","language":"en"}))
        assert json.loads(await ws.recv())["type"]=="ready"
        async def receive():
            while True:
                event=json.loads(await ws.recv())
                if event["type"]=="final":
                    return event["text"],time.monotonic()
        result=asyncio.create_task(receive())
        start=time.monotonic();last_voice=None
        try:
            for i,c in enumerate(chunks+[b"\0"*640]*160):
                await asyncio.sleep(max(0,start+.02*i-time.monotonic()))
                await ws.send(c)
                if i==final_voice:last_voice=time.monotonic()
                if result.done() and last_voice is not None:break
            text,at=await asyncio.wait_for(result,6)
            return {"file":filename,"expected":expected,"recognized":text,"matched":text==expected,"ms":round((at-last_voice)*1000)}
        finally:
            result.cancel()
async def main(args):
    rows=[]
    for _ in range(2):
        for filename,expr in [("done.wav","done"),("say-again.wav","say again"),("where-was-I.wav","where was i")]:
            rows.append(await measure(args.url,filename,expr))
    elapsed=[r["ms"] for r in rows]
    record={"method":"Recorded synthetic 16kHz PCM sent in 20ms frames at real-time pace. Time from sending last above-threshold audio frame to decoder final on local WebSocket; excludes browser playback and voice output.","platform":platform.platform(),"rows":rows,"medianMs":statistics.median(elapsed),"slowestMs":max(elapsed)}
    dest=ROOT/"evidence"/"decoder-latency.json"
    dest.parent.mkdir(exist_ok=True);dest.write_text(json.dumps(record,indent=2),encoding="utf-8")
    print(json.dumps(record))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--url",default="ws://127.0.0.1:3000/ws/commands");asyncio.run(main(p.parse_args()))
