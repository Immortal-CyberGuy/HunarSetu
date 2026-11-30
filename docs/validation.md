# Release evidence

## Project quota and default 3D, 29 November 2026

A live synthetic question reached the interpretation service successfully. New speech generation returned Google's HTTP 429. After updating the server, a Marathi public instruction reported a 71,773-second retry window. A repeat and a Hindi instruction returned the shared cooldown immediately. Chrome displayed the 20-hour wait alongside the exact written step. A simulated local busy response displayed a separate notice and kept the learner on step 1 with consent enabled. All 54 backend and 47 JavaScript tests passed. These requests sample the service at test time; Google AI Studio has the project's usage history.

The learner API suite used three synthetic credentials to check rotation across chat, translation and speech, shared model cooldowns and matching retry headers. A simulated restart recovered previously synthesized public instruction audio, a changed script required fresh synthesis, and personal responses stayed off disk. [Coach setup](learner-coach.md) · [Interactive graphics checks](studio-qa.md).

## Spoken replies and readable transcript · 29 November 2026

Using the existing Google key, the restarted service produced a 3.16-second Hindi lesson instruction and a 3.56-second response to a new Hindi question. Both were mono 24 kHz WAVs with nonzero speech peaks above 27,000 on a 16-bit scale. In a fresh Chrome session with gesture-required autoplay, the practice instruction, an English answer, and its replay all reached the native media element’s ended event. The page displayed the provider’s exact answer. Replay reused the first answer’s audio and made no second interpretation or synthesis request.

If Google’s primary voice is unavailable, the backend can attempt a second Google voice model. A failed synthesis leaves the reply token available for a retry until it expires. The learner can read the latest reply while speech is pending or unavailable. [Learner practice screenshot](../evidence/learner-reply.png).

## Conversational completion and read-ahead · 29 November 2026

The running Gemini service interpreted six learner turns correctly. A synthetic Hindi recording of “मैंने यह कर लिया” and a typed Roman Hindi report each authorized immediate completion. While a question was pending, “हाँ, लेकिन फिर से सुनाओ” requested replay, “अभी पूरा नहीं हुआ, बस अगला चरण सुनाओ” requested navigation, and “जी, इसे पूरा मान लीजिए” accepted completion. A question about knot count produced an answer. A fresh Chrome session using the real provider completed step 1, previewed step 3, then replayed step 3. The progress panel continued to show step 1 as the last confirmed step.

The Chrome test with a simulated provider exercised microphone capture, changing a request, retaining an outstanding question through inaudible input, ignoring a late result after pause, and reading ahead without marking the skipped group. The core tests cover out-of-order completion, undo, old checkpoints, and lesson transfer. The full JavaScript suite passed 45 tests. A separate check against the live speech synthesis service returned HTTP 429 from Google. Written feedback was available while spoken reply generation was quota-limited.

## API-only learner voice · 29 November 2026

The learner browser sends speech to the Gemini API and plays audio from the server. An API test double exercised English, Hindi and Tamil step narration, changing the language during the lesson, completion confirmation, stale replies, muted practice and service failures. Local recognition sockets, device speech and bundled learner recordings were blocked in this browser test. The keyless studio passed eight axe checks, and Chrome kept the last spoken checkpoint empty when the learner read and completed a written step.

A file-backed Chrome microphone played the bundled English question after the initial Bengali instruction. The browser sent 16 kHz audio to the running Gemini endpoint and received HTTP 200, detected English, Bengali reply, and the status action. Both the initial instruction and the status response returned playable Bengali WAVs through the API. The test measured 1,450 input frames and a peak amplitude of 32,741. This controlled run does not measure recognition accuracy on a physical loom.

A separate live Google test translated a custom English caption into Hindi in 7.76 seconds. An audio-only instruction was transcribed and translated into Bengali in 1.99 seconds. Redeeming its token produced 2.33 seconds of Bengali WAV audio in 3.19 seconds. The live translation used a loanword for “knot.” A later prompt revision gives Gemini common textile terms in context.

Two isolated profiles exercised a shared lesson: a teacher recorded an audio step and uploaded a playable demonstration. The learner opened the published link, received Hindi narration through the API fixture, watched the demonstration without changing progress, and reopened the saved lesson. Chrome’s emulated camera did not produce a usable take in a separate run, so that run did not verify camera capture.

All 42 JavaScript and 46 backend regression tests passed. Run `node tests/learner-coach-browser.cjs` for deterministic browser coverage and `node tests/learner-native-cloud.cjs --live --with-voice` on a locally configured server to send the repository’s synthetic microphone fixture through Google.

## Earlier mixed-mode learner release · 29 November 2026

Both built-in lessons ship with written steps in 11 languages. English and Hindi recordings play without a cloud key. Other languages use a matching installed voice or, when the learner enables Google for the session, request synthesized speech. The new Hindi activity and its original narration are adapted from [NIOS Home Science, chapter 24](https://cdn.nios.ac.in/cms/documents/2020/Jul/01/321-H-Lesson-24.pdf).

| Check | Observed result |
|---|---|
| JavaScript | All 38 tests passed. Coverage includes multilingual lesson content, imported lesson preservation, saved checkpoints per lesson, voice activity detection, multilingual controls and confirmation boundaries. |
| Backend | All 42 tests passed in the final full run. An earlier run under concurrent load expired the legacy two-second WebSocket test watchdog. |
| Learner browser | Chrome rendered each of the eleven learner languages at a width of 320 pixels without horizontal overflow. Selecting Marathi displayed the translated exercise while the original Hindi recording remained available. Changing lessons and reopening restored each checkpoint independently. See the [home screen](../evidence/learner-home.png), [mobile layout](../evidence/learner-mobile.png), and [practice screen](../evidence/learner-practice.png). |
| Voice integration | In a controlled browser, microphone PCM passed through voice activity detection, reached the provider stub and triggered a Tamil reply. The flow required a separate confirmation before progress changed. Pausing discarded a late answer. Muting suppressed synthesized speech requests. |
| Accessibility and layout | Eight automated axe WCAG A/AA scans plus keyboard focus and 16 layout and screen checks passed. |
| Live Hindi audio | On the first trial Gemini misheard the Hindi status question. With the revised lesson context and certificate-validated transport, Gemini transcribed “मैं कहाँ तक पहुँचा था?” correctly and chose the status action with a Hindi reply in 4.02 seconds. |
| Native browser microphone and live Gemini | In a fresh Chrome profile the file-backed microphone delivered the synthetic English question through the actual AudioWorklet. After the capture context switched to a silent audio output sink, it delivered 1,510 PCM frames with a peak amplitude of 32,741 and zero renderer errors. The real server returned HTTP 200, English detected, Bengali reply, and the status action. The earlier recording path suspended at zero packets on the same host. Run the optional test against a configured local server with `node tests/learner-native-cloud.cjs --live`. |
| Live cross-language audio | Gemini recognized the synthetic English “Where did I leave off?”, chose the status action, and answered in Bengali in 4.70 seconds. The saved checkpoint identified two steps complete and the third most recently played. In a second live Chrome run, controlled Hindi PCM fed to the worklet boundary produced a Bengali status receipt on screen and kept the practice at zero confirmed, one last played. |
| Live Tamil narration | The running local app served step one as a 24 kHz WAV containing 4.16 seconds of Tamil speech. The uncached request took 9.27 seconds. Another cold request took 20.55 seconds. An original recording is available while waiting. |

The speech trials used synthesized test fixtures. They establish that audio, translation and intent selection work for those inputs. Recognition accuracy with apprentices’ voices, Kashmiri speech, mixed-language conversations and loom noise still needs a field trial.

## Whole-lesson recording and everyday speech · 28 November

- The eight-second bundled recording contains a continuous sentence sequence about red, cream and blue knots. The acoustic draft proposed cuts at 1.89 and 4.89 seconds. All of the teacher audio stays in the lesson. Whisper recovered the three counts and colours in a separate recorded-input trial. Under load a cold caption run also exceeded its budget; teachers can review the acoustic steps and add or correct the words themselves.
- Chromium exercised file upload, retry after a simulated service failure, step preview, moving cuts, joining and splitting, publication, and microphone capture through MediaRecorder. An independent late caption response left teacher edits intact. Run `node tests/lesson-take.cjs` for the browser regression.
- Conversational tests use synthetic English and Hindi recordings. They exercise replay, position, explicit completion, negation and a clarification. The smaller recognizer sometimes mishears the words or assigns a low confidence even to a correct transcript. The app asks for clarification before changing progress when a completion is uncertain. Testing with a person at a loom remains open.
- Two isolated Chrome profiles completed a genuine upload, three-step acoustic draft, preview, publish, learner-link import and playback of the recorded instruction. The learner confirmed the first step, heard the second, and reloaded with both counters intact. The running desktop service also returned the same three intervals in 0.33 seconds on this sample.
- The new recorder entry, review, and published states had zero reported axe WCAG 2/2.1 A/AA violations in this run. Each state fit widths of 320, 390, 768 and 1280 pixels.
- All 25 JavaScript tests and all 30 backend tests passed in the 28 November run. The current pitch deck describes one-take recording. The local submission video still shows the earlier workflow.

### Earlier release checks

The native Windows app runs on Python 3.11 with the same source, UI assets, recognition models and pinned dependencies used by the Docker build. The official Docker Compose CLI validated the configuration. A clean Linux container run is assigned to the included CI job; this machine has no Docker Engine.

| Layer | What was exercised | Evidence |
|---|---|---|
| Intent, progress and data | 19 passing JavaScript tests covering command intent, progress, lessons and media transfer, temporary recovery, stalled audio and listening transport. | `npm test` |
| Backend | 16 backend protocol, API and sharing tests passed. Real positive and negative audio inputs were decoded after a reconnect. | [Speech measurements and limitations](../server/SPEECH_TESTS.md) |
| Browser | Ten close/new-tab restore cycles, teacher recording and publication, denied mic, failed clip, tab conflict, narrow layout and keyboard. | [Browser test record](../tests/BROWSER-RESULTS.md) |
| Physical-device pipeline simulation | Chromium's native file-backed microphone sent PCM through the original AudioWorklet. The running recognizer returned “done,” and the UI confirmed group one and played two. | [Native input result](../evidence/native-microphone.json) |
| Earlier full real-recognizer recovery | Synthesized speech supplied as a browser MediaStream. Four confirmations, tab close/reopen, “where was I?” and “say again.” The production UI saved and read back four confirmed/five played. | [Event record](../evidence/voice-recovery.json) |
| Workshop | Browser IndexedDB profile isolation, custom phrase, search/history, archive damaged attempt, teacher observation, export/import into a separate motif. | `node tests/workshop-smoke.cjs` |
| People and impact | Artisan feedback, room acoustics and benefit versus a normal recording require a participant. | Proposed pilot; no human efficacy result has been claimed. |

### Studio redesign verification · 27 November 2026

The workshop and sharing suites ran in Chromium against the redesigned app. The workshop test exercised independent local learners, revision history and lesson selection, conflicting writes, reload, teacher observations, command phrases, file export/import and recovery of a damaged attempt. In the sharing test, an isolated master profile recorded a real MediaRecorder audio clip and camera clip using Chromium's virtual devices. A separate learner profile downloaded the lesson, played the demonstration, retained both counters, confirmed a group and reopened the original link with its download endpoint deliberately blocked. Both suites passed.

Three regression tests exercise stalled media recovery, a temporary copy of the last durable teaching revision, and speech transport negotiation. A model-loading heartbeat keeps the interface responsive while native Vosk opens its files. Browsers that negotiate turn resets reuse the same recognizer during practice. A matching reset acknowledgement gates microphone packets and final results, and leaving practice closes the socket. Older hosts continue to use independent connections. The tests cover missing, stale and late results, a bounded cold start, cancellation, and a sustained long recording.

The running native Vosk service decoded “done” and “not done” in separate turns on a single recognizer. It then handled a disconnect and fresh connections, decoding both bundled fixtures with reported confidence 1.0. Reproduce with the backend container smoke command below. Cold startup on this Windows host during simultaneous builds measured 40.5 seconds for the Python Vosk import and 128.86 seconds for the English model. These figures describe startup under load on this Windows host. A workshop trial must measure response times with a person at the loom.

The official Docker Compose v2.39.4 accepted the project configuration. The Windows machine had no Docker Engine pipe or installed WSL distribution. An image startup on a clean Linux engine and physical phone testing remain release checks.

#### Stress and failure observations

The final redesigned Chromium stress run passed ten independent tab close/reopen cycles with four groups confirmed and five played. It also passed the subsequent status, repeat, negation, undo, teacher recording, revision pinning and microphone cancellation tests. In the denied-microphone case, the harness injected an HTTP 503 for a spoken acknowledgement, then reached its 20-second cutoff waiting for the next lesson clip to start. The app had previously played the first group and exposed working manual controls. That run exited 1. The same fault-injection case passed on the same build in the one-cycle run, along with the subsequent quota, temporary-session, reload, lock and audio retry checks. The harness now waits up to 65 seconds for that transition and prints both counters on failure. Before playback the application allows 25 seconds of inactivity, bounded by 45 seconds per attempt. No dedicated stress pass with that longer assertion deadline is claimed.

In an independently traced Edge run, a short WAV returned HTTP 206, emitted native media readiness and playback events, then failed to reach its end before the output watchdog. Subsequent clips played on that machine. The player reports a stalled output, reuses the audio element across successful lesson clips, and only automatically retries a clip that timed out before playback began. Physical audio output in a workshop still needs verification.

The first full browser-to-Vosk rehearsal confirmed two groups. The next identical synthetic command was decoded as "dirt" with reported confidence 0.475. The interface requested a repeat and retained two confirmed and three played. Recognition errors must not advance either checkpoint. The speech rehearsal now records each utterance and can repeat the same input up to twice, only when the UI explicitly asks for it and both counters remain unchanged.

In that follow-up the fourth synthetic "done" was first decoded as "and". The app requested repetition and kept three confirmed and four played. Repeating the same WAV through the real worklet and recognizer confirmed group four and played group five. Closing and reopening the tab restored 4/5. The fresh socket reported ready, but its next 821 PCM packets had a sampled peak of only 5 on a signed 16-bit scale. No final transcript arrived for "Where was I?" within 30 seconds, so this rehearsal exited 1 before spoken replay. The successful linked full-recovery event record predates this redesign. The current 10/10 controlled-transcript run separately verified the status and replay logic. This fixture result does not establish physical microphone reliability.

### Reproduce
Use a modern Node runtime to run `npm test`. Backend tests run from the repo root with the project environment: `python -m unittest discover -s tests -p "backend*test.py"`. For PCM recognition against the running native or Docker service use `python tests/backend_container_smoke.py --url ws://localhost:3000/ws/commands`. For the local Python network guard, run `python tests/offline_roundtrip.py` after installing models. The CI workflow includes a container with networking disabled for the same exercise.

Install Playwright as a development dependency with `npm install --no-save --package-lock=false playwright` and install its Chromium with `npx playwright install chromium`, then run `node tests/ui-smoke.cjs`, `node tests/workshop-smoke.cjs` and `node tests/lesson-sharing.cjs` in sequence. Each creates its own temporary profile. To reproduce the earlier speech rehearsal, install Python Playwright and FFmpeg, start the app, then run `python tests/voice_capture.py --fixtures tests/fixtures --video test-results/voice-rehearsal.mp4`. Supply `--browser` if using an installed Chromium executable.

The video labels the input as synthesized. It was recorded from the running app and includes played lesson audio. The seven-page pitch PDF contains selectable text; regenerate it with ReportLab and `python scripts/build_pitch.py`. Public uploads and portal verification remain separate from making these local files.
