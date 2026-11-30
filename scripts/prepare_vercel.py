"""Stage the keyless Vercel demo using only the repository's published application sources."""
import argparse
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def prepare(destination: Path):
    if destination.exists() and (not destination.is_dir() or any(destination.iterdir())):
        raise ValueError("Choose a new or empty deployment directory.")
    destination.mkdir(parents=True, exist_ok=True)
    files = subprocess.check_output(
        ["git", "ls-files", "-z", "--", "web/", "server/*.py"], cwd=ROOT
    ).decode().split("\0")
    for name in filter(None, files):
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, target)
    templates = ROOT / "deployment" / "vercel"
    for name in ("app.py", "vercel.json", ".python-version", ".vercelignore"):
        shutil.copyfile(templates / name, destination / name)
    packages = {"fastapi", "pydantic", "certifi", "websockets", "pillow", "uvicorn"}
    pins = [line for line in (ROOT / "requirements.txt").read_text().splitlines()
            if line.partition("==")[0] in packages]
    if len(pins) != len(packages):
        raise ValueError("A Vercel runtime dependency is missing from requirements.txt.")
    (destination / "requirements.txt").write_text("\n".join(pins) + "\n", encoding="utf-8")
    index = destination / "web" / "index.html"
    home = index.read_text(encoding="utf-8")
    if '<html lang="en">' not in home:
        raise ValueError("Cannot locate document recording configuration.")
    index.write_text(home.replace('<html lang="en">', '<html lang="en" data-recording-limit="120">', 1), encoding="utf-8")
    # A hosted learner can transfer packages directly; local SQLite links need the Docker volume.
    workshop = destination / "web" / "workshop.html"
    text = workshop.read_text(encoding="utf-8")
    marker = '<section id="share">'
    if text.count(marker) != 1:
        raise ValueError("Cannot locate Workshop sharing controls.")
    text = text.replace(marker, '<section id="hosted-link-publishing" hidden>')
    text = text.replace('href="#share">Share a lesson', 'href="#tool-transfer">Share a lesson package')
    text = text.replace('<details class="workshop-tool" id="tool-transfer">',
                        '<details class="workshop-tool" id="tool-transfer" open>')
    text = text.replace('<summary>Lesson transfer</summary>', '<summary id="share">Share a lesson package</summary>')
    text = text.replace('Packages contain the saved teacher audio',
                        'Download the selected lesson and send the file to your teammate. They can open Workshop and import it below. Packages contain the saved teacher audio')
    workshop.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    prepare(parser.parse_args().directory.resolve())
