"""Regenerate bundled, clearly labelled illustrative audio; no runtime TTS download."""
import argparse
import ctypes as C
import os
import wave
from pathlib import Path

from espeakng_loader import get_data_path, load_library

ROOT = Path(__file__).resolve().parents[1] / "web" / "assets"
SAMPLES = ["Two red knots.", "Three cream knots.", "Two blue knots.",
           "Three red knots.", "Four blue knots.", "Two cream knots."]
PROMPTS = {
    "en": {
        "confirmed": "Last group you marked complete:", "lastPlayed": "Last call I played:",
        "next": "Next group:", "noneConfirmed": "No group marked complete yet.",
        "nonePlayed": "No call played yet.", "finished": "Practice complete.",
        "first": "You are at the first group.", "undoEmpty": "No completion to undo.",
        "unclear": "I did not catch that. Please say it again.",
        "which": "Should I repeat this group, or mark it done?",
        "listen": "Listening.", "one": "one", "two": "two", "three": "three",
        "four": "four", "five": "five", "six": "six"},
    "hi": {
        "confirmed": "आपने आख़िरी बार यह समूह पूरा बताया:", "lastPlayed": "आख़िरी बार मैंने यह समूह सुनाया:",
        "next": "अगला समूह:", "noneConfirmed": "आपने अभी कोई समूह पूरा नहीं बताया है।",
        "nonePlayed": "अभी कोई समूह नहीं सुनाया गया है।", "finished": "अभ्यास पूरा हुआ।",
        "first": "आप पहले समूह पर हैं।", "undoEmpty": "वापस लेने के लिए कुछ नहीं है।",
        "unclear": "साफ़ सुनाई नहीं दिया। फिर से बोलिए।", "which": "समूह फिर से सुनाऊँ या इसे पूरा मानूँ?",
        "listen": "सुन रही हूँ।", "one": "एक", "two": "दो", "three": "तीन",
        "four": "चार", "five": "पाँच", "six": "छह"},
}

def synthesizer():
    lib = load_library()
    if lib is None:
        raise RuntimeError("Unable to load eSpeak NG")
    path = os.fsencode(str(Path(get_data_path()).parent))
    rate = lib.espeak_Initialize(2, 0, path, 0)
    if rate <= 0:
        raise RuntimeError("eSpeak initialization failed")
    chunks = []
    callback_type = C.CFUNCTYPE(C.c_int, C.POINTER(C.c_short), C.c_int, C.c_void_p)

    @callback_type
    def on_samples(samples, length, events):
        if samples and length:
            chunks.append(C.string_at(samples, length * 2))
        return 0

    lib.espeak_SetSynthCallback(on_samples)
    lib.espeak_SetParameter(1, 155, 0)
    lib.espeak_Synth.argtypes = [C.c_void_p, C.c_size_t, C.c_uint, C.c_int, C.c_uint,
                                 C.c_uint, C.c_void_p, C.c_void_p]

    def render(text, dest, lang):
        if lib.espeak_SetVoiceByName(lang.encode()) != 0:
            raise RuntimeError(f"Missing eSpeak voice: {lang}")
        payload = text.encode("utf-8") + b"\0"
        chunks.clear()
        if lib.espeak_Synth(payload, len(payload), 0, 1, 0, 1, None, None) != 0:
            raise RuntimeError("Speech synthesis failed")
        lib.espeak_Synchronize()
        if not chunks or not on_samples:
            raise RuntimeError("No audio received")
        dest = Path(dest)
        dest.parent.mkdir(parents=True, exist_ok=True)
        with wave.open(str(dest), "wb") as output:
            output.setparams((1, 2, rate, 0, "NONE", "not compressed"))
            output.writeframes(b"".join(chunks))
    return render

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--phrase")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--lang", default="en", choices=["en", "hi"])
    args = parser.parse_args()
    render = synthesizer()
    if args.phrase:
        if not args.out:
            parser.error("--out is required for a phrase")
        render(args.phrase, args.out, args.lang)
    else:
        for group, call in enumerate(SAMPLES, 1):
            render(call, ROOT / "sample" / f"{group}.wav", "en")
        for language, prompts in PROMPTS.items():
            for name, words in prompts.items():
                render(words, ROOT / "prompts" / language / f"{name}.wav", language)
        print(f"Generated {len(SAMPLES)} sample groups and {sum(map(len, PROMPTS.values()))} prompts")
