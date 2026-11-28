"""Generate synthetic recognition fixtures using eSpeak NG. Studio audio uses render_studio_audio.py."""
import argparse
import ctypes as C
import os
import wave
from pathlib import Path

from espeakng_loader import get_data_path, load_library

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
        parser.error("For a test fixture, provide --phrase and --out. For studio audio use render_studio_audio.py.")
