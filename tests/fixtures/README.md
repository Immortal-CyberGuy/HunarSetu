# Speech recognition fixtures

These 21 synthetic WAV files exercise HunarSetu’s English and Hindi command recognizer. Each contains 16 kHz mono, 16-bit PCM audio. They let developers replay the same input when checking a decoder or a change to the learner’s command parser.

| Files | Voice | What they exercise |
| --- | --- | --- |
| `speech-en-done.wav`, `speech-en-not-done.wav` | Windows David, English | A completion and its negation. The [container smoke test](../backend_container_smoke.py) and [offline round trip](../offline_roundtrip.py) use these filenames. |
| `done.wav`, `not-done.wav`, `go-back.wav`, `say-again.wav`, `where-was-I.wav` | Windows David, English | Short commands. The [latency probe](../latency_probe.py) replays completion, repeat and position requests at speaking speed. The two completion files contain the same PCM samples as their `speech-en-` counterparts. |
| `hi-nahi-hua.wav`, `hi-pichla.wav` | eSpeak NG, Hindi | Short Hindi commands for manual replay through the [recognition harness](../backend_recognition.py). |
| [conversation/](conversation/) | Windows David for six English sentences, Kokoro `hf_alpha` for six Hindi sentences | The [conversation runner](../conversation_recognition.py) checks the action taken after decoding, including replay, progress, explicit negation and clarification. |

## Run a check

From the repository root, start Docker Compose and exercise the two English fixtures packaged in the image.

```sh
docker compose up --build -d --wait
docker compose exec -T app python tests/backend_container_smoke.py
```

For all twelve conversational requests, use the project Python environment with the local English and Hindi Vosk models and Node.js installed.

```sh
python tests/conversation_recognition.py
```

For previous results and the scope of these synthetic checks, see the [speech test notes](../../server/SPEECH_TESTS.md). Accuracy with real speakers, accents and shop noise requires separate field testing.