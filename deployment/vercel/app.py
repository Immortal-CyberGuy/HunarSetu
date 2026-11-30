"""Keyless public demo. Durable link storage is provided by the Docker edition."""
import os
from pathlib import Path
from tempfile import gettempdir

os.environ.setdefault("TALIM_LESSON_DIR", str(Path(gettempdir()) / "kram-cache"))
os.environ["KRAM_FILE_SHARING_ONLY"] = "1"

from server.app import app
