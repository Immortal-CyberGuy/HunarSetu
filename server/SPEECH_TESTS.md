# Learner speech checks

## Natural requests, 28 November 2026

The learner can use whole sentences in English or Hindi and familiar mixed-script phrases. In Practice, the listening-language selector switches the local Vosk model while keeping the microphone and lesson position. Its initial choice follows the first Hindi or English preference reported by the browser. The two language models each listen to one language at a time.

The local acoustic rehearsal used six English Windows David sentences and six Hindi Kokoro hf_alpha sentences. Both spoken negatives kept the current step. English and Hindi requests to replay or recover position reached the intended action. “Can you show me how to do that?” selected the demonstration. Both first-person completions produced a confirmation question due to a low-confidence word. “अगला स्टेप बताओ” also requested confirmation. A short “हाँ” scored 0.484 in that trial and prompted another check. None of those unclear turns marked work complete. These synthetic samples do not measure readiness for field accents, code-switching, or workshop noise.

Use the project Python interpreter to run `python tests/conversation_recognition.py` after installing the Vosk models. The runner feeds unmodified 16 kHz WAVs into the production speech stream and sends its transcripts and confidence scores to the learner's actual JavaScript parser. It prints each interpreted action, so a confirmation question is visible separately from a successful one-turn completion. [Recorded fixtures](../tests/fixtures/conversation)

The browser regression uses a fresh Hindi-locale Chromium profile over the running app. It verifies an immediate switch to English, a status question, repeat, an explicit rejection, a low-confidence completion followed by a clear yes, and a stale yes after pause/resume. Use `node tests/conversation-browser.cjs` with Playwright installed and the app on port 3000. The test injects recognizer messages for deterministic UI interactions. [Browser test](../tests/conversation-browser.cjs)

## Earlier speech checks, 27 November 2026

These measurements exercise the key-free Vosk WebSocket service on Windows with Python 3.11.5. Each generated utterance was sent as 16 kHz mono PCM to a fresh connection, followed by a flush. This checks recognition and protocol behavior for synthetic voices. It is not a human accuracy benchmark.

| Spoken fixture | Generated voice | Recognized text | Minimum word confidence |
| --- | --- | --- | --- |
| done | Windows David, English | done | 1.000 |
| say again | Windows David, English | say again | 1.000 |
| repeat please | Windows David, English | repeat please | 0.962 |
| repeat the group | Windows David, English | repeat the group | 1.000 |
| go back | Windows David, English | go back | 1.000 |
| where was I | Windows David, English | where was i | 1.000 |
| take it back | Windows David, English | take it back | 1.000 |
| not done | Windows David, English | not done | 1.000 |
| repeat | Windows David, English | rupees | 0.621 |
| undo | Windows David, English | and you | 0.398 |
| पीछे जाओ | eSpeak NG, Hindi | पीछे जाओ | 0.836 |
| वापस लो | eSpeak NG, Hindi | वापस लो | 0.597 |
| अभी डन नहीं हुआ | eSpeak NG, Hindi | अभी नहीं हुआ | 0.455 |
| हो गया | eSpeak NG, Hindi | होगा | 0.623 |

The frontend must reject negations, unrelated words and unclear input. Several synthesized Hindi or mixed-language inputs were misheard. Listing a phrase as supported by the interpreter does not mean the acoustic recognizer always hears it. Demo testers should document the performance of their actual microphone, speaker, device and room. The supported English alternatives above make it possible to run the complete recovery scenario even when an isolated one-word command is repeatedly rejected.

The test harness is tests/backend_recognition.py. Pass a listening WebSocket URL, a command language and one or more synthetic or consented WAV fixtures. A non-empty final contains a unique session event ID; permanently retaining audio is unnecessary. Unit/protocol checks run with python -m unittest discover -s tests -p "backend*test.py".


## Packaging verification

Nine Python unit/protocol cases passed. The standalone official Docker Compose v2.39.4 validator accepted docker-compose.yml. The locked dependency set resolved for CPython 3.11, Linux x86-64; the pure-Python srt 3.5.3 wheel was built from its source distribution. The Linux Vosk wheel links to libstdc++.so.6, libm.so.6, libgcc_s.so.1 and libc.so.6. Dockerfile pins the official Python multi-platform base manifest digest. A local Docker Engine run was unavailable on this Windows host.

For the clean-container speech check, start with docker compose up -d --build --wait and run docker compose exec -T app python tests/backend_container_smoke.py. It checks connection recovery and the two packaged English fixtures through the real speech model. The same command with an explicit local service URL passed on the native Windows service with both fixture confidences of 1.0.
