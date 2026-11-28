# Speech dependencies

Talim Saathi uses Vosk's offline recognizer with the small Indian English and Hindi model packs published by Alpha Cephei. Transcription runs in the application container. Each model runs with its full vocabulary, so negated phrases can reach the command interpreter for rejection. Choosing a language selects one acoustic model for that command session. The teacher's clip is played directly and may be in a different language.

| Pack | Download bytes | SHA-256 of the official ZIP | License |
| --- | ---: | --- | --- |
| vosk-model-small-en-in-0.4 | 37573330 | 20663dcac4d5cb783a579c54d98339344a688e4ec6e1b4a4b059fd1235454cc7 | Apache 2.0 |
| vosk-model-small-hi-0.22 | 44458845 | 7c50a10866889f0ac21d912c20537a055a597ed09fc1d3e5bcd798f9f0017e48 | Apache 2.0 |

[Official model catalogue and licences](https://alphacephei.com/vosk/models) · [Vosk API and software licence](https://github.com/alphacep/vosk-api) · [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)

The first container build downloads the archives and checks the table's SHA-256 digests before extracting them. Later runs use the stored models even when external network access is unavailable. For a native Python 3.11 launch, run python scripts/fetch_models.py first. An optional --cache directory may hold the ZIPs under their official filenames. No environment variables or secret keys are required.

Model metadata in /readyz indicates presence of each pack. Acoustic models load lazily on first connection for the chosen language. /healthz checks process availability. The frontend owns all lessons, progress and command decisions. The service processes command audio in memory, with a limit of six concurrent WebSocket sessions. At localhost audio stays on the reviewer's machine; if deployed, audio travels to the chosen host. Use HTTPS for hosted microphone access and preserve the originating Host header on reverse proxies. Command and draft endpoints process audio in memory. The sharing endpoint stores the lesson revision the teacher explicitly chooses to share.

## Teacher dictation

Continuous English and Hindi lessons use multilingual Whisper small through pywhispercpp 1.5.1. The CPU model is shared between teacher requests, with a separate decode for each recording. A full-lesson WAV is processed in memory. Draft text is editable and the lesson keeps the source recording. Recognition can mishear a colour or count. Automatic mode uses the language detected in the recording. Teachers may select English or Hindi explicitly. For other languages the app finds pauses and the teacher can add captions. Missing dictation weights activate the smaller Vosk fallback, followed by pause-based drafting when words are unavailable.

The official quantized weight file is ggml-small-q5_1.bin, 190,085,487 bytes. The fetch script pins revision f281eb45af861ab5e5297d23694b7d46e090c02c and verifies SHA-256 ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb before installation. A normal Docker or Windows setup downloads this file alongside the command models. Subsequent dictation uses only local files. [Whisper.cpp weights](https://huggingface.co/ggerganov/whisper.cpp/blob/f281eb45af861ab5e5297d23694b7d46e090c02c/ggml-small-q5_1.bin) · [Whisper model and MIT licence](https://github.com/openai/whisper) · [pywhispercpp bindings](https://github.com/absadiki/pywhispercpp)
