"""Exercise the ASGI WebSocket handshake, controls and PCM framing without a server."""
import asyncio
import json
import unittest

from server.app import create_app


class StubRecognizer:
    def AcceptWaveform(self, data):
        return data == b"\x01\x00"

    def Result(self):
        return '{"text":"repeat","result":[{"conf":0.97}]}'

    def FinalResult(self):
        return '{"text":""}'

    def Reset(self):
        pass


class StubModels:
    def recognizer(self, language):
        return StubRecognizer()

    def available(self):
        return {"en": True, "hi": True}


async def exchange(messages, origin="http://localhost:3000"):
    inbox = asyncio.Queue()
    for message in [{"type": "websocket.connect"}, *messages]:
        inbox.put_nowait(message)
    sent = []

    async def send(message):
        sent.append(message)

    scope = {"type": "websocket", "path": "/ws/commands", "raw_path": b"/ws/commands",
             "scheme": "ws", "query_string": b"", "headers": [
                 (b"host", b"localhost:3000"), (b"origin", origin.encode())],
             "asgi": {"version": "3.0", "spec_version": "2.4"},
             "subprotocols": [], "root_path": "", "client": ("127.0.0.1", 1111),
             "server": ("localhost", 3000)}
    await asyncio.wait_for(create_app(StubModels())(scope, inbox.get, send), 2)
    return sent


def control(data):
    return {"type": "websocket.receive", "text": json.dumps(data)}


class ProtocolTests(unittest.IsolatedAsyncioTestCase):
    async def test_pcm_final_is_idempotently_identifiable(self):
        events = await exchange([control({"type": "start", "language": "en"}),
                                 {"type": "websocket.receive", "bytes": b"\x01\x00"},
                                 control({"type": "reset"}), control({"type": "flush"}),
                                 control({"type": "stop"})])
        payloads = [json.loads(item["text"]) for item in events if item["type"] == "websocket.send"]
        self.assertEqual([item["type"] for item in payloads], ["ready", "final"])
        self.assertEqual(payloads[1]["session"], payloads[0]["session"])
        self.assertEqual(payloads[1]["text"], "repeat")
        self.assertEqual(events[-1]["code"], 1000)

    async def test_browser_receives_loading_before_ready(self):
        events = await exchange([control({"type": "start", "language": "en", "reportLoading": True}),
                                 control({"type": "stop"})])
        self.assertEqual([json.loads(item["text"])["type"] for item in events if "text" in item],
                         ["loading", "ready"])

    async def test_negotiated_reset_preserves_session_and_orders_finals(self):
        speech = {"type": "websocket.receive", "bytes": b"\x01\x00"}
        events = await exchange([control({"type": "start", "language": "en", "turnReset": True}),
                                 speech, control({"type": "reset", "turn": "2"}), speech,
                                 control({"type": "stop"})])
        sent = [json.loads(item["text"]) for item in events if "text" in item]
        self.assertTrue(sent[0]["turnReset"])
        self.assertEqual([item["type"] for item in sent], ["ready","final","listening","final"])
        self.assertEqual(sent[2]["turn"], "2")
        self.assertEqual(sent[1]["session"], sent[3]["session"])
        self.assertNotEqual(sent[1]["id"], sent[3]["id"])

    async def test_invalid_first_frame_replies_with_help(self):
        for first in [control({"type": "start", "language": "xx"}),
                      {"type": "websocket.receive", "bytes": b"xx"}]:
            events = await exchange([first])
            self.assertEqual(json.loads(events[-2]["text"])["type"], "error")
            self.assertEqual(events[-1]["code"], 1008)

    async def test_invalid_frame_does_not_emit_an_intent(self):
        events = await exchange([control({"type": "start", "language": "hi"}),
                                 {"type": "websocket.receive", "bytes": b"x"}])
        self.assertEqual([json.loads(item["text"])["type"] for item in events if "text" in item],
                         ["ready", "error"])

    async def test_refuse_foreign_browser_origin(self):
        events = await exchange([], origin="https://unknown.invalid")
        self.assertEqual(events[0]["type"], "websocket.close")
        self.assertEqual(events[0]["code"], 1008)


if __name__ == "__main__":
    unittest.main()
