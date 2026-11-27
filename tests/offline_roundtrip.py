"""Start a fresh service on loopback, block Python's external DNS/connections and test both models."""
import asyncio
import ipaddress
import json
import socket
import sys
import threading
import time
from pathlib import Path
from unittest.mock import patch
from urllib.request import ProxyHandler, build_opener

import uvicorn

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend_recognition import recognize
from server.app import create_app

def permit(host):
    if host in (None, "", "localhost"):
        return
    try:
        if ipaddress.ip_address(host).is_loopback:
            return
    except ValueError:
        pass
    raise RuntimeError(f"External destination blocked by offline test: {host}")

async def exercise(base):
    cases = [("en", "speech-en-done.wav", "done"), ("en", "speech-en-not-done.wav", "not done")]
    for language, name, expected in cases:
        result = await recognize(base, language, ROOT/"tests"/"fixtures"/name)
        if [e["text"] for e in result["events"]] != [expected]:
            raise AssertionError(result)
    from server.app import ModelRegistry
    if ModelRegistry(ROOT/"models").recognizer("hi") is None:
        raise AssertionError("Hindi model could not load")

def main():
    getaddr = socket.getaddrinfo
    connect = socket.socket.connect
    connect_ex = socket.socket.connect_ex
    def resolve(host, *args, **kwargs):
        permit(host)
        return getaddr(host,*args,**kwargs)
    def guarded(fn):
        def wrapped(sock, address):
            if isinstance(address,tuple):
                permit(address[0])
            return fn(sock,address)
        return wrapped
    with patch.object(socket,"getaddrinfo",resolve), patch.object(socket.socket,"connect",guarded(connect)), patch.object(socket.socket,"connect_ex",guarded(connect_ex)):
        try:
            socket.getaddrinfo("offline-check.invalid",80)
        except RuntimeError:
            pass
        else:
            raise AssertionError("Offline guard failed")
        with socket.socket() as listener:
            listener.bind(("127.0.0.1",0));listener.listen()
            port=listener.getsockname()[1]
            svc=uvicorn.Server(uvicorn.Config(create_app(),log_level="warning",access_log=False))
            thread=threading.Thread(target=svc.run,kwargs={"sockets":[listener]},daemon=True)
            thread.start()
            try:
                deadline=time.monotonic()+20
                while not svc.started and time.monotonic()<deadline:
                    time.sleep(.05)
                if not svc.started: raise TimeoutError("Local ASGI service did not start")
                client=build_opener(ProxyHandler({}))
                with client.open(f"http://127.0.0.1:{port}/readyz",timeout=5) as response:
                    assert json.load(response)["ready"]
                asyncio.run(exercise(f"ws://127.0.0.1:{port}/ws/commands"))
                print("PASS: loopback-only Python networking; both models loaded and English positive/negative PCM verified.")
            finally:
                svc.should_exit=True;thread.join(15)

if __name__ == "__main__":
    main()
