# Release evidence

The native Windows app runs on Python 3.11 with the same source, UI assets, recognition models and pinned dependencies used by the Docker build. The official Docker Compose CLI validated the configuration. A clean Linux container run is assigned to the included CI job; this machine has no Docker Engine.

| Layer | What was exercised | Evidence |
|---|---|---|
| Intent, progress and data | 13 deterministic tests for strict phrases, idempotence, corrected progress, version pins, library and imports. | `npm test` |
| Backend | Nine protocol/unit tests. Real positive and negative audio inputs were decoded after a reconnect. | [Speech measurements and limitations](../server/SPEECH_TESTS.md) |
| Browser | Ten close/new-tab restore cycles, teacher recording and publication, denied mic, failed clip, tab conflict, narrow layout and keyboard. | [Browser test record](../tests/BROWSER-RESULTS.md) |
| Physical-device pipeline simulation | Chromium's native file-backed microphone sent PCM through the original AudioWorklet. The running recognizer returned “done,” and the UI confirmed group one and played two. | [Native input result](../evidence/native-microphone.json) |
| Full real-recognizer recovery | Synthesized speech supplied as a browser MediaStream. Four confirmations, tab close/reopen, “where was I?” and “say again.” The production UI saved and read back four confirmed/five played. | [Event record](../evidence/voice-recovery.json) |
| Workshop | Browser IndexedDB profile isolation, custom phrase, search/history, archive damaged attempt, teacher observation, export/import into a separate motif. | `node tests/workshop-smoke.cjs` |
| People and impact | Artisan feedback, room acoustics and benefit versus a normal recording require a participant. | Proposed pilot; no human efficacy result has been claimed. |

### Reproduce
Use a modern Node runtime to run `npm test`. Backend tests run from the repo root with the project environment: `python -m unittest discover -s tests -p "backend*test.py"`. For PCM recognition against the running native or Docker service use `python tests/backend_container_smoke.py --url ws://localhost:3000/ws/commands`. For the local Python network guard, run `python tests/offline_roundtrip.py` after installing models. The CI workflow includes a container with networking disabled for the same exercise.

Install Playwright as a development dependency with `npm install --no-save --package-lock=false playwright` and install its Chromium with `npx playwright install chromium`, then run `node tests/ui-smoke.cjs` and `node tests/workshop-smoke.cjs`. Each creates its own temporary profile. To reproduce the release screen recording, install Python Playwright and FFmpeg, start the app, then run `python tests/voice_capture.py --fixtures tests/fixtures --video release/Talim-Saathi-Demo.mp4`. Supply `--browser` if using an installed Chromium executable.

The video labels the input as synthesized. It was recorded from the running app and includes played lesson audio. The seven-page pitch PDF contains selectable text; regenerate it with ReportLab and `python scripts/build_pitch.py`. Public uploads and portal verification remain separate from making these local files.
