# Multilingual learner coach

Open the learner studio, choose a reply language, and enable the Google voice coach for that practice session. A request sends one short learner utterance (or its typed equivalent), the current instruction, lesson title, and practice counters to the Talim Saathi server. It forwards these fields to Google's Gemini API using a server-side key. The app holds audio in memory for the turn. Google's handling of requests depends on the account and service terms. [Google’s Gemini API terms](https://ai.google.dev/gemini-api/terms)

## Server setup

Set `GEMINI_API_KEY` in the server environment, or copy `.env.example` to the ignored project `.env` and fill in that field. The native server and Docker setup also recognize `GOOGLE_API_KEY`. Shell credentials take precedence over the project file. Keep the key on the server. Restart the native app or run `docker compose up -d` after a configuration change. A keyless installation opens the learner studio with written instructions and practice buttons.

The configured default is `gemini-3.5-flash-lite`. Override `TALIM_GEMINI_MODEL` with a compatible Gemini model available to your account. It must support inline audio on the generateContent endpoint and structured JSON responses. The model interprets accents, code-switching and the learner's request in a single call. Google Translate is unnecessary for this flow. [Model capabilities](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) · [Audio input](https://ai.google.dev/gemini-api/docs/audio) · [Structured responses](https://ai.google.dev/gemini-api/docs/structured-output)

Spoken practice uses the server’s Gemini speech API for every language, including English and Hindi. The browser handles microphone capture and playback. If narration fails, the learner can retry the current step or read it. The speech generation call uses Gemini 3.8 Flash TTS and its Kore voice. It depends on model access and the account’s quota. [Google speech-generation reference](https://ai.google.dev/gemini-api/docs/speech-generation)

## Turn behavior

- `GET /api/learner/coach` returns provider, model, and whether a key is configured. The first learner request verifies provider availability.
- `POST /api/learner/turn` accepts exactly one text utterance or base64 16 kHz mono PCM16 WAV of up to 15 seconds. Each turn includes `replyLanguage` (or `auto`) and `context` with the lesson title, instruction, selected step, last completed and last played steps, total, and pending confirmation flags. It returns the transcript, detected language, reply language, reply, and a validated practice action. Progress-changing confirmations are bound to the pending action. The API never writes a learner checkpoint. For a position question in a supported language, both the displayed reply and its voice token use the saved counters and the same localized labels as lesson narration.
- A learner can ask for an instruction in another language, ask what colour or quantity was specified, hear their place, or request a replay. Explicit completion and undo requests open a confirmation. A separate affirmative in the matching context or the on-screen control confirms the change. Unclear speech leaves progress in place.
- `POST /api/learner/narration` renders a bundled step or localized progress labels in the selected language. The server reconstructs the words from its own catalog and validated counters. A bounded memory cache reuses identical narrations across turns. It accepts no free-form text.
- A custom lesson step can be sent to `POST /api/learner/lesson-step` with its caption or the recorded instruction for translation and API narration. Learner consent covers the lesson content sent for this purpose.
- Eligible replies include a single-use voice token good for 90 seconds. A POST to `/api/learner/speech/{token}` redeems it for WAV audio. A muted client never requests synthesis.
- Google provider errors and quota limits return short actionable error codes. Direct typed input and local practice controls remain available when the cloud service cannot answer. The host limits concurrency and turns per minute. Check provider quota and billing before exposing a keyed host publicly.

Exercise the transport, configuration, validated audio, translation and confirmation policy with `python -m unittest discover -s tests -p "backend_learner_coach_test.py"`. These deterministic tests simulate Google and require no key.
