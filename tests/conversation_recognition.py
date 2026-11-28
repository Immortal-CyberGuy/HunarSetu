"""Exercise real speech decoding and the learner's intent parser on labeled synthetic recordings.

Run python tests/conversation_recognition.py from the project Python environment.
The bundled Vosk models and Node are required. Print the hypothesis and action
for each recording so a clarification can be distinguished from direct confirmation.
"""
import json
from pathlib import Path
import subprocess
import sys
import wave

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from server.app import ModelRegistry, SpeechStream

EXAMPLES = [
    ("en-repeat", ["repeat"]), ("en-status", ["status"]),
    ("en-done", ["done", "checkNext"]), ("en-negative", ["negative"]),
    ("en-missed", ["repeat"]), ("en-video", ["demonstration"]),
    ("hi-repeat", ["repeat"]), ("hi-status", ["status"]),
    ("hi-done", ["done", "checkNext"]), ("hi-negative", ["negative"]),
    ("hi-next", ["checkNext"]), ("hi-yes", ["done","checkNext"]),
]
PARSER = """
import {parseCommand} from './web/core.js';
let data = '';
for await(const chunk of process.stdin) data += chunk;
const cases = JSON.parse(data);
for(const example of cases) {
  example.actions = example.events.map(e =>
    parseCommand(e.text,e.confidence,{}, {meanConfidence:e.meanConfidence,awaitingAnswer:example.name==='hi-yes'}));
}
console.log(JSON.stringify(cases));
"""

def examine():
    models = ModelRegistry(ROOT / "models")
    cases = []
    for name, expected in EXAMPLES:
        stream = SpeechStream(models.recognizer(name[:2]), name)
        events = []
        with wave.open(str(ROOT / "tests" / "fixtures" / "conversation" / (name + ".wav")), "rb") as sample:
            assert (sample.getframerate(),sample.getsampwidth(),sample.getnchannels()) == (16000,2,1)
            while pcm := sample.readframes(2048):
                event = stream.accept(pcm)
                if event:
                    events.append(event)
            final = stream.flush()
            if final:
                events.append(final)
        cases.append({"name":name,"events":events,"expected":expected})
    decoded = subprocess.run(["node","--input-type=module","--eval",PARSER],cwd=ROOT,
                             input=json.dumps(cases),capture_output=True,text=True,encoding="utf8",check=True)
    results = json.loads(decoded.stdout)
    passed = 0
    for example in results:
        actions = example["actions"]
        ok = len(actions) == 1 and actions[0] in example["expected"]
        passed += ok
        print(("PASS" if ok else "MISS"),json.dumps(example,ensure_ascii=True))
    print(f"{passed}/{len(results)} synthetic utterances produced their intended behavior.")
    return int(passed != len(results))

if __name__ == "__main__":
    raise SystemExit(examine())
