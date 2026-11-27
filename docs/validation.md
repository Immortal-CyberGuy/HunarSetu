# Release evidence

The native Windows app runs on Python 3.11 with the same source, UI assets, recognition models and pinned dependencies used by the Docker build. The official Docker Compose CLI validated the configuration. A clean Linux container run is assigned to the included CI job; this machine has no Docker Engine.

| Layer | What was exercised | Evidence |
|---|---|---|
| Intent, progress and data | 19 passing JavaScript tests covering command intent, progress, lessons and media transfer, temporary recovery, stalled audio and listening transport. | `npm test` |
| Backend | 16 backend protocol, API and sharing tests passed. Real positive and negative audio inputs were decoded after a reconnect. | [Speech measurements and limitations](../server/SPEECH_TESTS.md) |
| Browser | Ten close/new-tab restore cycles, teacher recording and publication, denied mic, failed clip, tab conflict, narrow layout and keyboard. | [Browser test record](../tests/BROWSER-RESULTS.md) |
| Physical-device pipeline simulation | Chromium's native file-backed microphone sent PCM through the original AudioWorklet. The running recognizer returned “done,” and the UI confirmed group one and played two. | [Native input result](../evidence/native-microphone.json) |
| Full real-recognizer recovery | Synthesized speech supplied as a browser MediaStream. Four confirmations, tab close/reopen, “where was I?” and “say again.” The production UI saved and read back four confirmed/five played. | [Event record](../evidence/voice-recovery.json) |
| Workshop | Browser IndexedDB profile isolation, custom phrase, search/history, archive damaged attempt, teacher observation, export/import into a separate motif. | `node tests/workshop-smoke.cjs` |
| People and impact | Artisan feedback, room acoustics and benefit versus a normal recording require a participant. | Proposed pilot; no human efficacy result has been claimed. |

### Studio redesign verification · 27 November 2026

The workshop and sharing suites ran in Chromium against the redesigned app. The workshop test exercised independent local learners, revision history and lesson selection, conflicting writes, reload, teacher observations, command phrases, file export/import and recovery of a damaged attempt. In the sharing test, an isolated master profile recorded a real MediaRecorder audio clip and camera clip using Chromium's virtual devices. A separate learner profile downloaded the lesson, played the demonstration, retained both counters, confirmed a group and reopened the original link with its download endpoint deliberately blocked. Both suites passed.

Three regression tests exercise stalled media recovery, a temporary copy of the last durable teaching revision, and speech transport negotiation. A model-loading heartbeat keeps the interface responsive while native Vosk opens its files. Browsers that negotiate turn resets reuse the same recognizer during practice. A matching reset acknowledgement gates microphone packets and final results, and leaving practice closes the socket. Older hosts continue to use independent connections. The tests cover missing, stale and late results, a bounded cold start, cancellation, and a sustained long recording.

The running native Vosk service decoded “done” and “not done” in separate turns on a single recognizer. It then handled a disconnect and fresh connections, decoding both bundled fixtures with reported confidence 1.0. Reproduce with the backend container smoke command below. Cold startup on this Windows host during simultaneous builds measured 40.5 seconds for the Python Vosk import and 128.86 seconds for the English model. These figures describe startup under load on this Windows host. A workshop trial must measure response times with a person at the loom.

The official Docker Compose v2.39.4 accepted the project configuration. The Windows machine had no Docker Engine pipe or installed WSL distribution. An image startup on a clean Linux engine and physical phone testing remain release checks.

### Reproduce
Use a modern Node runtime to run `npm test`. Backend tests run from the repo root with the project environment: `python -m unittest discover -s tests -p "backend*test.py"`. For PCM recognition against the running native or Docker service use `python tests/backend_container_smoke.py --url ws://localhost:3000/ws/commands`. For the local Python network guard, run `python tests/offline_roundtrip.py` after installing models. The CI workflow includes a container with networking disabled for the same exercise.

Install Playwright as a development dependency with `npm install --no-save --package-lock=false playwright` and install its Chromium with `npx playwright install chromium`, then run `node tests/ui-smoke.cjs`, `node tests/workshop-smoke.cjs` and `node tests/lesson-sharing.cjs` in sequence. Each creates its own temporary profile. To reproduce the release screen recording, install Python Playwright and FFmpeg, start the app, then run `python tests/voice_capture.py --fixtures tests/fixtures --video release/Talim-Saathi-Demo.mp4`. Supply `--browser` if using an installed Chromium executable.

The video labels the input as synthesized. It was recorded from the running app and includes played lesson audio. The seven-page pitch PDF contains selectable text; regenerate it with ReportLab and `python scripts/build_pitch.py`. Public uploads and portal verification remain separate from making these local files.
