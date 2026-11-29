"""Render the bundled studio voice offline. Development only: kokoro-onnx==0.5.0."""
import argparse
import json
import wave
from pathlib import Path

import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

COUNTS = {
    "en": ("one", "two", "three", "four", "five", "six"),
    "hi": ("एक", "दो", "तीन", "चार", "पाँच", "छह"),
}
SAMPLES = ("Two red knots.", "Three cream knots.", "Two blue knots.",
           "Three red knots.", "Four blue knots.", "Two cream knots.")
PROMPTS = {
    "en": {
        "noneConfirmed": "You haven't marked any steps finished yet.",
        "nonePlayed": "You haven't heard the first instruction yet.",
        "finished": "That's the last step. Your practice is saved.",
        "first": "You're on the first step.",
        "undoEmpty": "There isn't a finished step to undo yet.",
        "unclear": "I missed that. Could you say it again?",
        "which": "Would you like to hear that again, or have you finished this step?",
        "checkNext": "Have you finished this step? Say yes to move on, or no to stay here.",
        "stay": "Okay. Take your time.",
        "resume": "Welcome back. You can ask where you left off.",
    },
    "hi": {
        "noneConfirmed": "आपने अभी कोई हिस्सा पूरा नहीं बताया है।",
        "nonePlayed": "पहला निर्देश अभी सुनना है।",
        "finished": "अभ्यास पूरा हो गया। आपकी जगह सहेज ली है।",
        "first": "आप पहले हिस्से पर हैं।",
        "undoEmpty": "अभी कोई हिस्सा पूरा नहीं हुआ है।",
        "unclear": "सुनाई नहीं दिया। एक बार फिर कहेंगे?",
        "which": "फिर से सुनना है, या यह हिस्सा पूरा हो गया?",
        "checkNext": "क्या यह हिस्सा पूरा हो गया? आगे बढ़ने के लिए हाँ कहें। यहीं रहने के लिए नहीं कहें।",
        "stay": "ठीक है। आराम से कीजिए।",
        "resume": "आप वापस आ गए। अपनी जगह पूछने के लिए कहें, मैं कहाँ था?",
    },
}

def lines():
    yield 'en', 'lesson-example.wav', 'First, tie two red knots. Next, take the cream yarn and tie three knots. Finally, switch to blue and tie two more knots.'
    for index, text in enumerate(SAMPLES, 1):
        yield "en", f"sample/{index}.wav", text
    for lang, prompts in PROMPTS.items():
        phrases = dict(prompts)
        for index, count in enumerate(COUNTS[lang], 1):
            phrases[f"confirmed-{index}"] = (f"You marked step {count} finished." if lang == "en"
                                              else f"आपने हिस्सा {count} पूरा बताया था।")
            phrases[f"heard-{index}"] = (f"The last instruction you heard was step {count}." if lang == "en"
                                          else f"आख़िरी बार आपने हिस्सा {count} सुना था।")
        for name, text in phrases.items():
            yield lang, f"prompts/{lang}/{name}.wav", text

def write_wav(path, audio, rate):
    peak = float(np.max(np.abs(audio)))
    if not np.isfinite(peak) or peak < .001:
        raise RuntimeError(f"Empty voice render for {path.name}")
    audio = np.clip(audio * min(2.0, .88 / peak), -1, 1)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as output:
        output.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        output.writeframes((audio * 32767).astype("<i2").tobytes())

def learner_lines():
    path = Path(__file__).resolve().parents[1] / "web/assets/lessons/catalog.json"
    catalog = json.loads(path.read_text(encoding="utf8"))
    weave = catalog["hi-plain-weave-v1"]
    rows = {"en": weave["en"], "hi": weave["hi"], "knots": catalog["sample-v1"]["hi"]}
    for index, text in enumerate(catalog["paper-dart-v1"]["en"], 1):
        yield "en", f"lessons/en-paper-dart/{index}.wav", text
    for key, lang, folder in (("hi", "hi", "hi-plain-weave"), ("en", "en", "en-plain-weave"), ("knots", "hi", "hi-knots")):
        for index, text in enumerate(rows[key], 1):
            yield lang, f"lessons/{folder}/{index}.wav", text

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True)
    parser.add_argument("--voices", required=True)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "web/assets")
    parser.add_argument("--learner-library", action="store_true", help="Render the bilingual learner-library audio only.")
    args = parser.parse_args()
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(args.model, sess_options=options, providers=["CPUExecutionProvider"])
    narrator = Kokoro.from_session(session, args.voices)
    for lang, name, text in (learner_lines() if args.learner_library else lines()):
        voice, locale = ("af_heart", "en-us") if lang == "en" else ("hf_alpha", "hi")
        audio, rate = narrator.create(text, voice=voice, lang=locale, speed=(.97 if args.learner_library else .94 if name == 'lesson-example.wav' else .96))
        write_wav(args.output / name, audio, rate)
        print(name, flush=True)

if __name__ == "__main__":
    main()
