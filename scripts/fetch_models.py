"""Install pinned, checksum-verified Vosk models. Internet is needed only at build time."""
import argparse
import hashlib
import os
from pathlib import Path
from shutil import copyfileobj
import tempfile
from urllib.request import urlopen
from zipfile import ZipFile

from fetch_dictation import install_dictation

ROOT = Path(__file__).resolve().parents[1]
MODELS = {
    "vosk-model-small-en-in-0.4": "20663dcac4d5cb783a579c54d98339344a688e4ec6e1b4a4b059fd1235454cc7",
    "vosk-model-small-hi-0.22": "7c50a10866889f0ac21d912c20537a055a597ed09fc1d3e5bcd798f9f0017e48",
}


def install(name, expected, target, cache):
    destination = target / name
    marker = destination / ".source-sha256"
    if (marker.is_file() and marker.read_text().strip() == expected
            and (destination / "am/final.mdl").is_file()):
        print(f"{name}: installed", flush=True)
        return
    target.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="install-", dir=target) as stage:
        temp = Path(stage)
        archive = cache / f"{name}.zip" if cache else None
        if archive is None or not archive.is_file():
            archive = temp / "model.zip"
            url = f"https://alphacephei.com/vosk/models/{name}.zip"
            print(f"Downloading {url}", flush=True)
            with urlopen(url, timeout=180) as response, archive.open("wb") as output:
                copyfileobj(response, output)
        with archive.open("rb") as data:
            actual = hashlib.file_digest(data, "sha256").hexdigest()
        if actual != expected:
            raise RuntimeError(f"{name}: checksum mismatch; refusing installation")
        with ZipFile(archive) as data:
            for info in data.infolist():
                parts = Path(info.filename).parts
                if not parts or parts[0] != name or ".." in parts or Path(info.filename).is_absolute():
                    raise RuntimeError("Unexpected archive layout")
            data.extractall(temp)
        candidate = temp / name
        if not (candidate / "am/final.mdl").is_file():
            raise RuntimeError(f"{name}: incomplete model")
        (candidate / ".source-sha256").write_text(expected + "\n", encoding="ascii")
        if destination.exists():
            raise RuntimeError(f"{destination} already exists without a valid installation marker")
        os.replace(candidate, destination)
        print(f"{name}: verified {actual} and installed", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", type=Path, default=ROOT / "models")
    parser.add_argument("--cache", type=Path, help="Directory of official ZIP archives")
    args = parser.parse_args()
    for model, checksum in MODELS.items():
        install(model, checksum, args.target, args.cache)
    install_dictation(args.target, args.cache)
