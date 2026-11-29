"""Persist only the finite, public catalog of built-in instructional speech."""
import hashlib
import os
import re
import tempfile
from pathlib import Path


class PublicInstructionCache:
    MAX_BYTES = 1024 * 1024

    def __init__(self, directory, model):
        self.directory = Path(directory)
        self.voice_version = f"{model}|Kore|wav-24000|v1"

    def entry(self, selection, script):
        # Narration.script() has already verified the lesson, language and step
        # against the catalog. Regional variants and progress-related text stay in memory.
        language = selection.language.lower()
        if selection.kind != "instruction" or not re.fullmatch(r"[a-z]{2,3}", language):
            return None
        slot = f"{selection.lessonId}|{selection.selected}|{language}"
        filename = hashlib.sha256(slot.encode()).hexdigest() + ".wavcache"
        signature = hashlib.sha256(f"{self.voice_version}|{language}|{script}".encode()).digest()
        return self.directory / filename, signature

    def read(self, entry):
        path, signature = entry
        try:
            with path.open("rb") as stream:
                if stream.read(len(signature)) != signature:
                    return None
                audio = stream.read(self.MAX_BYTES + 1)
            if len(audio) <= self.MAX_BYTES and audio[:4] == b"RIFF" and audio[8:12] == b"WAVE":
                return audio
        except OSError:
            pass
        return None

    def write(self, entry, audio):
        if len(audio) > self.MAX_BYTES or audio[:4] != b"RIFF" or audio[8:12] != b"WAVE":
            return
        path, signature = entry
        temp = None
        try:
            self.directory.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=self.directory, delete=False) as stream:
                temp = stream.name
                stream.write(signature)
                stream.write(audio)
            os.replace(temp, path)
            temp = None
        except OSError:
            # A read-only or full volume must not interrupt a successfully voiced step.
            pass
        finally:
            if temp:
                try:
                    Path(temp).unlink(missing_ok=True)
                except OSError:
                    pass
