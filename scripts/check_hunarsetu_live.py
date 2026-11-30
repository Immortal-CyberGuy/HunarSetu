"""Opt-in live Google smoke. The selected local photo/audio are sent through your configured project.
Example: python scripts/check_hunarsetu_live.py --image paper.jpg --wav question.wav
With no files, the service receives only a short test question. The studio must already be running.
"""
import argparse
import asyncio
import base64
import json
from pathlib import Path
import sys
import time
from urllib.error import HTTPError
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen
import wave

from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed


async def check(base, picture, voice, question):
    fields = {"context":{"lessonId":"paper-dart-v1","title":"Paper dart",
              "steps":["Crease the paper.","Fold both top corners toward the centre line.","Fold a sloping edge inward."],
              "selected":2,"confirmed":1,"language":"en"}}
    request = Request(base + "/api/learner/live/token", data=json.dumps(fields).encode(),
                      headers={"Content-Type":"application/json", "Origin":base})
    with urlopen(request, timeout=30) as result:
        token = json.load(result)
    socket = token["socket"]
    if urlsplit(socket).hostname != "generativelanguage.googleapis.com" or urlsplit(socket).scheme != "wss":
        raise ValueError("Unexpected Live provider")
    endpoint = socket + "?access_token=" + quote(token["token"],safe="")
    async with connect(endpoint,open_timeout=20,close_timeout=5,proxy=None) as ws:
        async def send(body):
            await ws.send(json.dumps(body))
        await send({"setup":{"model":token["model"]}})
        if "setupComplete" not in json.loads(await asyncio.wait_for(ws.recv(),20)):
            raise ValueError("Google did not acknowledge setup")
        frame_at = None
        async def video_frames():
            nonlocal frame_at
            while picture is not None:
                await send({"realtimeInput":{"video":{"mimeType":"image/jpeg","data":picture}}})
                frame_at=time.monotonic()
                await asyncio.sleep(1.1)
        async def utterance():
            await asyncio.sleep(1.4)
            if voice is None:
                await send({"realtimeInput":{"text":question}})
                return
            for pos in range(0,len(voice),2560):
                block=voice[pos:pos+2560]
                await send({"realtimeInput":{"audio":{"mimeType":"audio/pcm;rate=16000",
                                                       "data":base64.b64encode(block).decode()}}})
                await asyncio.sleep(len(block)/32000)
            await send({"realtimeInput":{"audioStreamEnd":True}})
        tasks=[asyncio.create_task(video_frames()),asyncio.create_task(utterance())]
        heard, reply, audio = "", "", 0
        try:
            async with asyncio.timeout(55):
                while True:
                    msg=json.loads(await ws.recv())
                    tools=[]
                    for call in msg.get("toolCall",{}).get("functionCalls",[]):
                        age=None if frame_at is None else round((time.monotonic()-frame_at)*1000)
                        output={"cameraVisible":age is not None and age<2400,"frameAgeMs":age} if call["name"]=="view_status" else {"applied":False}
                        tools.append({"id":call["id"],"name":call["name"],"response":output})
                    if tools:
                        await send({"toolResponse":{"functionResponses":tools}})
                    content=msg.get("serverContent",{})
                    heard+=content.get("inputTranscription",{}).get("text","")
                    reply+=content.get("outputTranscription",{}).get("text","")
                    for part in content.get("modelTurn",{}).get("parts",[]):
                        audio+=len(base64.b64decode(part.get("inlineData",{}).get("data","")))
                    if content.get("turnComplete") and audio and reply:
                        print("Model:",token["model"])
                        if heard: print("Heard:",heard)
                        print("Reply:",reply,"\nNative audio bytes:",audio)
                        return
        finally:
            for task in tasks: task.cancel()
            await asyncio.gather(*tasks,return_exceptions=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url",default="http://127.0.0.1:3000")
    parser.add_argument("--image",type=Path,help="Optional JPEG under 400 KiB")
    parser.add_argument("--wav",type=Path,help="Optional 16 kHz mono 16-bit PCM WAV, up to 15 seconds")
    parser.add_argument("--question",default="Please say hello.",help="Used when no WAV is supplied")
    args=parser.parse_args()
    base=args.url.rstrip("/")
    url=urlsplit(base)
    if url.hostname not in {"127.0.0.1","localhost","::1"} or url.scheme not in {"http","https"} or url.path:
        parser.error("Use the root URL of your local HunarSetu app.")
    picture=voice=None
    if args.image:
        raw=args.image.read_bytes()
        if len(raw)>400*1024 or not raw.startswith(b"\xff\xd8"): parser.error("Supply a JPEG under 400 KiB.")
        picture=base64.b64encode(raw).decode()
    if args.wav:
        with wave.open(str(args.wav),"rb") as wav:
            if (wav.getnchannels(),wav.getsampwidth(),wav.getframerate(),wav.getcomptype())!=(1,2,16000,"NONE") or not 0<wav.getnframes()<=240000:
                parser.error("Supply up to 15 seconds of mono 16-bit 16 kHz PCM.")
            voice=bytes(6400)+wav.readframes(wav.getnframes())+bytes(23040)
    try: asyncio.run(check(base,picture,voice,args.question))
    except HTTPError as error:
        print("Local Live service returned HTTP",error.code,file=sys.stderr);return 1
    except (ConnectionClosed,TimeoutError,OSError,ValueError,KeyError) as error:
        print("Live test did not complete:",type(error).__name__,file=sys.stderr);return 1
    return 0


if __name__=="__main__":
    sys.exit(main())
