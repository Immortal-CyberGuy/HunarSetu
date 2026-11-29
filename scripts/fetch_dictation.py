"""Install the multilingual teacher-dictation model from a pinned upstream revision."""
import hashlib
import os
from pathlib import Path
from shutil import copyfileobj
from tempfile import NamedTemporaryFile
from urllib.request import urlopen

FILENAME = "ggml-small-q5_1.bin"
REVISION = "f281eb45af861ab5e5297d23694b7d46e090c02c"
SHA256 = "ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb"
URL = f"https://huggingface.co/ggerganov/whisper.cpp/resolve/{REVISION}/{FILENAME}"


def checksum(path):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def ensure_model_readable(path):
    # Docker installs these public weights as root and decodes as the service user.
    mode = path.stat().st_mode
    if mode & 0o444 != 0o444:
        path.chmod(mode | 0o444)


def install_dictation(target, cache=None):
    target.mkdir(parents=True, exist_ok=True)
    destination = target / FILENAME
    if destination.exists():
        if checksum(destination) != SHA256:
            raise RuntimeError(f"Unexpected checksum for {destination}. Replace the damaged file before retrying.")
        ensure_model_readable(destination)
        print(f"{FILENAME}: installed", flush=True)
        return
    candidate = cache / FILENAME if cache else None
    temporary = None
    try:
        with NamedTemporaryFile(dir=target, prefix="dictation-", suffix=".part", delete=False) as output:
            temporary = Path(output.name)
            if candidate and candidate.is_file():
                with candidate.open("rb") as source:
                    copyfileobj(source, output)
            else:
                print(f"Downloading {URL}", flush=True)
                with urlopen(URL, timeout=180) as source:
                    copyfileobj(source, output)
        if checksum(temporary) != SHA256:
            raise RuntimeError("Unexpected checksum in downloaded teacher dictation weights.")
        ensure_model_readable(temporary)
        os.replace(temporary, destination)
    finally:
        if temporary:
            temporary.unlink(missing_ok=True)
    print(f"{FILENAME}: verified and installed", flush=True)


if __name__ == "__main__":
    install_dictation(Path(__file__).resolve().parents[1] / "models")
