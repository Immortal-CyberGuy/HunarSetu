"""Keyless public demo. Durable link storage is provided by the Docker edition."""
import os
from pathlib import Path
from tempfile import gettempdir

os.environ.setdefault("HUNARSETU_LESSON_DIR", str(Path(gettempdir()) / "hunarsetu-cache"))
os.environ["HUNARSETU_FILE_SHARING_ONLY"] = "1"

from server.app import app
