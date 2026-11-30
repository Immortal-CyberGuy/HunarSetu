import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi import FastAPI, HTTPException

from server import tutorial_import as imp
from tests.backend_sharing_test import call


def output():
    return {"title":"Paper sleeve","status":"ready","materials":["paper"],
            "gaps":[], "steps":[{"instruction":"Fold the right edge in by 2 cm.","firstCue":1,"lastCue":1,
                               "evidence":"right edge","kind":"narration","start":4,"end":8,"visualCue":""},
                              {"instruction":"Press the crease flat.","firstCue":2,"lastCue":2,"evidence":"flat crease",
                               "kind":"shown","start":12,"end":15,"visualCue":"A flat crease"}]}


class TutorialImportTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.provider = Mock(return_value=output())
        self.header=[(b"content-type",b"application/json")]

    def make(self, key="test-only"):
        env={name:"" for name in ("GEMINI_API_KEY","GEMINI_API_KEY_2","GEMINI_API_KEY_3","GOOGLE_API_KEY")}
        env["GEMINI_API_KEY"]=key
        with patch.dict(os.environ, env):
            app=FastAPI()
            app.include_router(imp.tutorial_router(self.root,self.provider))
            return app

    async def post(self, app, body, extra=()):
        status, raw = await call(app,"POST","/api/tutorials/import",[json.dumps(body).encode()],self.header+list(extra))
        return status,json.loads(raw)

    def test_watch_short_and_share_normalize_only_official_https_targets(self):
        for link in ("https://www.youtube.com/watch?v=gZQI1Z_viNg&t=50","youtu.be/gZQI1Z_viNg","https://m.youtube.com/shorts/gZQI1Z_viNg"):
            self.assertEqual(imp.video_id(link),"gZQI1Z_viNg")
        for link in ("https://youtube.com.fake/watch?v=gZQI1Z_viNg","https://youtube.com:443/watch?v=gZQI1Z_viNg",
                     "http://example.org","https://www.youtube.com/playlist?list=123","https://youtube.com/watch?v=gZQI1Z_viNg&v=x"):
            with self.assertRaises(HTTPException):
                imp.video_id(link)

    def test_vtt_srt_plain_cues_have_real_spans_and_time_order(self):
        cues=imp.parse_cues("WEBVTT\n\nNOTE ignore\nnotes\n\n00:00:04.200 --> 00:00:08.900 align:start\n<v One>Fold the edge.</v>\n\n00:12.000 --> 00:16.000\nPress the crease.")
        self.assertEqual([(c["start"],c["end"],c["text"]) for c in cues],[(4,8,"Fold the edge."),(12,16,"Press the crease.")])
        self.assertEqual(imp.parse_cues("1\n00:00:08,500 --> 00:00:10,100\nAdd 2 cm.\n")[0]["start"],8)
        self.assertEqual([c["start"] for c in imp.parse_cues("0:04\nFold the edge.\n0:12 Press flat.")],[4,12])
        self.assertEqual(len(imp.parse_cues("1. Fold the edge. 2. Press the crease.")),2)
        self.assertEqual(imp.parse_cues("WEBVTT\n\nfold-1\n00:01.00 --> 00:04.00\nFold.\n\nfold-2\n00:05.00 --> 00:08.00\nPress.")[0]["text"],"Fold.")
        with self.assertRaises(HTTPException):
            imp.parse_cues("00:12 --> invalid\nFold")
        with self.assertRaises(HTTPException):
            imp.parse_cues("0:12 Step one.\n0:05 Too early.")

    async def test_keyless_packing_instructions_keep_source_times(self):
        text = "0:01 Line of sight matters.\n0:04 Line the box with paper.\n0:12 Wrap the folded garment."
        status, lesson = await self.post(self.make(key=""), {"transcript": text, "language": "en"})
        self.assertEqual(status, 200, lesson)
        self.assertEqual([(step["transcript"], step["sourceEvidence"]["start"]) for step in lesson["groups"]],
                         [("Line the box with paper.", 4), ("Wrap the folded garment.", 12)])
        self.provider.assert_not_called()

    async def test_public_video_is_sent_as_media_and_returns_provenance(self):
        status,result=await self.post(self.make(),{"url":"https://youtu.be/gZQI1Z_viNg","language":"en"})
        self.assertEqual(status,200,result)
        content=self.provider.call_args.args[0]["contents"][0]["parts"]
        self.assertEqual(content[-1]["fileData"]["fileUri"],"https://www.youtube.com/watch?v=gZQI1Z_viNg")
        self.assertEqual(result["tutorial"]["sourceLabel"],"AI-derived from video narration")
        self.assertEqual(result["groups"][1]["sourceEvidence"]["kind"],"shown")
        self.assertEqual(result["groups"][1]["sourceEvidence"]["start"],12)
        self.assertEqual(result["tutorial"]["materials"],["paper"])

    async def test_supplied_captions_authoritatively_set_evidence_and_time(self):
        app=self.make()
        hindi=output()
        hindi["title"]="कागज़ का आवरण"
        hindi["steps"][0]["instruction"]="दायाँ किनारा 2 सेमी अंदर मोड़ें।"
        hindi["steps"][1]["instruction"]="तह दबाएँ।"
        self.provider.return_value=hindi
        text="00:00:30,000 --> 00:00:34,000\nFold the right edge in by 2 cm.\n\n00:00:40,000 --> 00:00:42,000\nPress the crease flat."
        status,result=await self.post(app,{"transcript":text,"url":"https://youtu.be/gZQI1Z_viNg","language":"hi"})
        self.assertEqual(status,200,result)
        parts=self.provider.call_args.args[0]["contents"][0]["parts"]
        self.assertFalse(any("fileData" in p for p in parts))
        first=result["groups"][0]["sourceEvidence"]
        self.assertEqual((first["start"],first["end"],first["lines"],first["text"]),(30,34,[1,1],"Fold the right edge in by 2 cm."))
        self.assertEqual(result["language"],"hi")
        self.provider.return_value=output()
        status,result=await self.post(app,{"transcript":"Fold the right edge in by 2 cm.\nPress the crease flat."})
        self.assertEqual(status,200);self.assertIsNone(result["groups"][0]["sourceEvidence"]["start"])

    async def test_wrong_language_gets_text_only_translation_and_anchors_survive(self):
        translated={"title":"कागज़ का आवरण","materials":["कागज़"],"gaps":[],"steps":[
            {"instruction":"दायाँ किनारा 2 सेमी अंदर मोड़ें।","visualCue":""},
            {"instruction":"तह को दबाएँ।","visualCue":"एक सपाट तह"}]}
        self.provider.side_effect=[output(),translated]
        status,result=await self.post(self.make(),{"url":"https://youtu.be/gZQI1Z_viNg","language":"hi"})
        self.assertEqual(status,200,result)
        self.assertEqual([s["sourceEvidence"]["start"] for s in result["groups"]],[4,12])
        self.assertEqual(result["groups"][0]["transcript"],translated["steps"][0]["instruction"])
        self.assertEqual(result["groups"][0]["sourceEvidence"]["text"],"right edge")
        correction=self.provider.call_args_list[1].args[0]
        self.assertNotIn("fileData",correction["contents"][0]["parts"][0])
        translated["steps"][0]["instruction"]="दायाँ किनारा 20 सेमी अंदर मोड़ें।"
        self.provider.side_effect=[output(),translated]
        status,result=await self.post(self.make(),{"url":"https://youtu.be/gZQI1Z_viNg","language":"hi"})
        self.assertEqual((status,result["detail"]["code"]),(502,"invalid_tutorial_language"))

    async def test_bad_grounding_and_nonprocedural_video(self):
        app=self.make()
        for edit in ("badindex","numbers","order"):
            draft=output()
            if edit=="badindex": draft["steps"][0]["lastCue"]=100
            if edit=="numbers": draft["steps"][0]["instruction"]="Fold it 20 cm."
            if edit=="order": draft["steps"][1]["start"]=2
            self.provider.return_value=draft
            body=({"url":"https://youtu.be/gZQI1Z_viNg"} if edit=="order" else {"transcript":"Fold it 2 cm.\nPress it flat."})
            status,result=await self.post(app,body)
            self.assertEqual((status,result["detail"]["code"]),(502,"invalid_tutorial"))
        self.provider.return_value={"status":"nonprocedural"}
        status,result=await self.post(app,{"url":"https://youtu.be/gZQI1Z_viNg"})
        self.assertEqual((status,result["detail"]["code"]),(422,"nonprocedural"))

    async def test_keyless_explicit_transcript_quota_and_origin(self):
        text="00:05 Fold the paper in half.\n00:15 Press along the crease.\n00:25 Turn it over."
        app=self.make("")
        status,result=await self.post(app,{"transcript":text})
        self.assertEqual(status,200,result)
        self.assertEqual((result["tutorial"]["engine"],result["groups"][-1]["sourceEvidence"]["start"]),("extractive",25))
        self.assertEqual(result["language"],"en")
        self.assertEqual((await self.post(app,{"url":"https://youtu.be/gZQI1Z_viNg"}))[0],503)
        status,result=await self.post(app,{"transcript":text,"language":"hi"})
        self.assertEqual(status,503)
        self.provider.assert_not_called()
        self.provider.side_effect=imp.quota_error(180)
        cloud=self.make()
        status,result=await self.post(cloud,{"transcript":text})
        self.assertEqual(result["tutorial"]["engine"],"extractive")
        status,result=await self.post(cloud,{"url":"https://youtu.be/gZQI1Z_viNg"})
        self.assertEqual((status,result["detail"]["retryAfterSeconds"]),(429,180))
        status,_=await self.post(cloud,{"transcript":text},[(b"origin",b"https://other.test"),(b"host",b"studio.test")])
        self.assertEqual(status,403)
