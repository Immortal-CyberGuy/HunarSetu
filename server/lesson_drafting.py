"""Build editable practice steps from a continuous recording. Times refer to the source WAV."""
import asyncio
import io
import json
import math
import sys
import wave
from array import array
from statistics import mean
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Request
from starlette.requests import ClientDisconnect

from .teacher_dictation import DictationTimedOut, DictationUnavailable


RATE = 16000
MAX_SECONDS = 180
MAX_BODY = RATE * 2 * MAX_SECONDS + 64 * 1024
MAX_SEGMENTS = 6
FRAME = RATE // 50
MIN_STEP = 0.65
NO_TRANSCRIPT = "Listen to each proposed step and edit its boundaries before saving."


def read_recording(body):
    try:
        with wave.open(io.BytesIO(body), "rb") as wav:
            if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getcomptype()) != (1, 2, RATE, "NONE"):
                raise HTTPException(415, "Send a 16 kHz mono PCM16 WAV recording.")
            frames = wav.getnframes()
            if frames > RATE * MAX_SECONDS:
                raise HTTPException(413, "Choose a recording of three minutes or less.")
            if frames < RATE // 3:
                raise HTTPException(422, "The recording is too short to hear an instruction.")
            pcm = wav.readframes(frames)
            if len(pcm) != frames * 2:
                raise HTTPException(422, "The recording ended early. Select the original audio again.")
    except (EOFError, wave.Error, ValueError) as exc:
        raise HTTPException(415, "The lesson audio could not be read as a WAV recording.") from exc
    return pcm


def audible_pauses(pcm):
    samples = array("h")
    samples.frombytes(pcm)
    if sys.byteorder != "little":
        samples.byteswap()
    levels = []
    for start in range(0, len(samples), FRAME):
        frame = samples[start:start + FRAME]
        levels.append(math.sqrt(sum(value * value for value in frame) / len(frame)))
    ordered = sorted(levels)
    # An occasional click must not turn a silent recording into a lesson.
    if sum(level >= 38 for level in levels) < 8:
        raise HTTPException(422, "The recording is silent or too quiet. Check the microphone and try again.")
    speech_level = ordered[(len(ordered) - 1) * 90 // 100]
    floor = ordered[(len(ordered) - 1) // 5]
    threshold = max(38, min(speech_level * 0.20, max(floor * 1.8, speech_level * 0.055)))
    starts = []
    quiet_since = None
    for index, level in enumerate(levels):
        if level <= threshold:
            if quiet_since is None:
                quiet_since = index
        elif quiet_since is not None:
            duration = (index - quiet_since) / 50
            if quiet_since and duration >= 0.35:
                starts.append(((index + quiet_since) / 100, 1.5 + min(duration, 3)))
            quiet_since = None
    return starts


def recognize_words(pcm, recognizer):
    words = []

    def append(raw):
        for item in json.loads(raw).get("result", []):
            word = item.get("word", "").strip()
            start, end = item.get("start"), item.get("end")
            if word and isinstance(start, (int, float)) and isinstance(end, (int, float)) and 0 <= start < end:
                words.append((word, start, end, item.get("conf", 1)))

    # Vosk word offsets remain relative to the recording across all accepted utterances.
    for offset in range(0, len(pcm), RATE):
        if recognizer.AcceptWaveform(pcm[offset:offset + RATE]):
            append(recognizer.Result())
    append(recognizer.FinalResult())
    return words


def boundary_candidates(pauses, words):
    candidates = list(pauses)
    markers = {"then", "finally", "फिर", "तत्पश्चात", "अंततः", "इसकेबाद"}
    context_markers = {"now", "next", "step", "अब", "अगला", "अगली", "चरण"}
    counts = {"one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
              "eleven", "twelve", "एक", "दो", "तीन", "चार", "पाँच", "पांच", "छह", "सात", "आठ", "नौ", "दस"}
    colours = {"red", "blue", "cream", "green", "black", "white", "yellow", "gold", "orange", "brown",
               "pink", "purple", "लाल", "नीला", "नीली", "नीले", "हरा", "हरे", "हरी", "पीला", "पीले",
               "सफेद", "सफ़ेद", "काला", "काली", "काले", "गुलाबी", "क्रीम"}
    units = {"knot", "knots", "stitch", "stitches", "गाँठ", "गांठ", "गाँठें", "गांठें"}
    tokens = [item[0].casefold().strip(".,!?;:।") for item in words]
    for i in range(1, len(words)):
        text, start, _, _ = words[i]
        previous = words[i - 1]
        gap = max(0, start - previous[2])
        before = previous[0].casefold().strip(".,!?;:")
        token = text.casefold().strip(".,!?;:")
        # Consecutive named knot counts are separate calls even when spoken in one breath.
        if (i + 1 < len(tokens) and (tokens[i].isdecimal() or tokens[i] in counts)
                and tokens[i + 1] in colours and tokens[i - 1] in units):
            candidates.append(((previous[2] + start) / 2, 3.6 + min(gap, 2)))
        # "the next knot" and "and then" belong together in the source audio.
        if token in markers or token in context_markers and before not in {"the", "your", "this", "a", "इन", "इस"}:
            if i < 2 or before in {"and", "और"} and i < 3:
                continue
            cut = (start + previous[2]) / 2
            if before in {"and", "और"}:
                cut = (previous[1] + words[i - 2][2]) / 2
            candidates.append((cut, 3.5 + min(gap, 2)))
        elif i >= 2 and previous[0].endswith((".", "?", "!", "\u0964")):
            candidates.append(((previous[2] + start) / 2, 2.7 + min(gap, 2)))
        elif gap >= 0.60:
            candidates.append(((previous[2] + start) / 2, 1 + min(gap, 3)))
    return candidates


def draft_steps(pcm, language, registry, unavailable):
    duration = len(pcm) / (RATE * 2)
    pauses = audible_pauses(pcm)
    words = []
    warnings = []
    engine = "pauses"
    detected = language if language in ("en", "hi") else "und"
    if language in ("en", "hi", "auto"):
        try:
            words, detected = registry.teacher.transcribe(pcm, language)
            engine = "whisper"
        except DictationTimedOut:
            warnings.append("The transcription engine was busy. Your audio is ready to review using its pauses.")
        except DictationUnavailable:
            try:
                if language == "auto":
                    raise unavailable("Choose English or Hindi for fallback dictation.")
                words = recognize_words(pcm, registry.recognizer(language))
                engine = "vosk"
                warnings.append("The primary dictation model is unavailable. A smaller model supplied draft captions.")
            except unavailable:
                warnings.append("The speech model is unavailable. The proposed steps use pauses in your recording.")
        if not words and not warnings:
            warnings.append("Speech could not be transcribed clearly. The proposed steps use pauses in your recording.")
        if words and mean(word[3] for word in words) < 0.75:
            warnings.append("Some words were unclear. Check the transcript against your recording.")
        elif words:
            warnings.append("Check the draft captions, especially colours and numbers, against your recording.")
    else:
        warnings.append("For this language, steps use pauses in the original audio. You can add the transcript during review.")

    candidates = boundary_candidates(pauses, words)
    selected = []
    group_limit = False
    for time, score in sorted(candidates, key=lambda candidate: (-candidate[1], candidate[0])):
        if not MIN_STEP <= time <= duration - MIN_STEP or any(abs(time - chosen) < MIN_STEP for chosen in selected):
            continue
        if len(selected) >= MAX_SEGMENTS - 1:
            group_limit = True
            continue
        selected.append(time)
    if group_limit:
        warnings.append("Nearby instructions were kept together to fit six practice steps. The full recording is included.")
    elif not selected and duration >= 12:
        warnings.append("No clear change of step was detected. You can split the recording during review.")
    if not words:
        warnings.append(NO_TRANSCRIPT)
    cuts = [0.0, *sorted(round(value, 3) for value in selected), duration]
    segments = []
    for start, end in zip(cuts, cuts[1:]):
        transcript = " ".join(word for word, left, right, _ in words if start <= (left + right) / 2 < end)
        for punctuation in ",.!?;:\u0964":
            transcript = transcript.replace(" " + punctuation, punctuation)
        if len(transcript) > 1200:
            warnings.append("A long transcript was shortened to fit the lesson. Its audio is complete.")
            transcript = transcript[:1200].rsplit(" ", 1)[0]
        segments.append({"start": start, "end": end, "transcript": transcript})
    return {"duration": duration, "language": detected, "engine": engine if words else "pauses", "method": "transcript" if words else "pauses",
            "segments": segments, "warnings": warnings}


def drafting_router(registry, model_unavailable):
    router = APIRouter()
    dictation_slots = asyncio.Semaphore(2)
    pause_slots = asyncio.Semaphore(2)

    @router.post("/api/lesson-draft")
    async def draft(request: Request, language: str = "en"):
        origin = request.headers.get("origin")
        if origin:
            address = urlsplit(origin)
            if address.scheme not in ("http", "https") or address.netloc != request.headers.get("host"):
                raise HTTPException(403, "Create lessons from this app.")
        if language not in ("en", "hi", "auto", "other"):
            raise HTTPException(422, "Select automatic language, English, Hindi or another recording language.")
        if request.headers.get("content-type", "").split(";")[0].strip().lower() not in ("audio/wav", "audio/x-wav", "audio/wave"):
            raise HTTPException(415, "Send the recording as audio/wav.")
        length = request.headers.get("content-length")
        if length is not None:
            if not length.isascii() or not length.isdigit() or len(length) > 12:
                raise HTTPException(400, "Invalid recording length.")
            if int(length) > MAX_BODY:
                raise HTTPException(413, "Choose a recording of three minutes or less.")
        slots = pause_slots if language == "other" else dictation_slots
        if slots.locked():
            raise HTTPException(503, "Two lessons are being prepared. Try again shortly.")
        async with slots:
            body = bytearray()
            try:
                async with asyncio.timeout(90):
                    async for chunk in request.stream():
                        if len(body) + len(chunk) > MAX_BODY:
                            raise HTTPException(413, "Choose a recording of three minutes or less.")
                        body.extend(chunk)
            except (TimeoutError, ClientDisconnect) as exc:
                raise HTTPException(408, "The recording upload was interrupted. Try again.") from exc
            pcm = read_recording(body)
            return await asyncio.to_thread(draft_steps, pcm, language, registry, model_unavailable)

    return router
