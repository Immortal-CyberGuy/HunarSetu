FROM python:3.11-slim-bookworm@sha256:ef56ae98435cc40d8a27020b0b32a9941515acd5840f0fba34858bb34dd362d1
WORKDIR /opt/hunarsetu
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY scripts/fetch_models.py scripts/fetch_dictation.py scripts/
RUN python scripts/fetch_models.py
COPY server/ server/
COPY web/ web/
COPY tests/backend_recognition.py tests/backend_container_smoke.py tests/backend_test.py tests/backend_protocol_test.py tests/backend_sharing_test.py tests/backend_drafting_test.py tests/backend_recheck_test.py tests/backend_learner_coach_test.py tests/backend_dart_vision_test.py tests/
COPY tests/backend_live*test.py tests/backend_tutorial*test.py tests/
COPY tests/fixtures/speech-en-done.wav tests/fixtures/speech-en-not-done.wav tests/fixtures/
# Vosk resolves Path.home() on import. Give the unprivileged process an actual passwd entry.
RUN groupadd --system --gid 65532 hunarsetu && useradd --system --uid 65532 --gid 65532 --home-dir /opt/hunarsetu --no-create-home hunarsetu
RUN install -d -m 0700 -o hunarsetu -g hunarsetu /opt/hunarsetu/.shared-lessons
USER hunarsetu:hunarsetu
RUN python -B -c "from server.app import ROOT, ModelRegistry; registry = ModelRegistry(ROOT / 'models'); registry.recognizer('en'); registry.recognizer('hi')"
COPY tests/offline_roundtrip.py tests/offline_roundtrip.py
EXPOSE 8000
CMD ["python", "-B", "-m", "uvicorn", "server.app:app", "--host", "0.0.0.0", "--port", "8000", "--ws", "websockets", "--ws-max-size", "65536", "--ws-max-queue", "8", "--no-access-log"]
