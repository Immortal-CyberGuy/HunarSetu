# Talim Saathi

A voice-first practice companion for individual carpet-weaving apprentices. A teacher records or uploads one continuous explanation. The studio proposes practice steps and keeps the original voice. The apprentice repeats, confirms or reviews them by voice and can recover after a break. The app keeps **the last group the learner marked complete** separate from **the last instruction actually played**. Scaler × Wispr Flow · India Runs on Voice · Inclusive education.

## Studio interface

The home screen features an original woven rug that can be rotated with a pointer or arrow keys. Use **View in 3D** to load the renderer and **Home** to reset the view. The still image and lesson controls work on devices without WebGL. **Commands** opens a keyboard-accessible English/Hindi reference. Opening it during practice pauses listening.

The repository includes the built JavaScript, local fonts, icons and artwork under `web/`. Starting the app uses those files directly. After editing the component sources under `ui/`, run `npm ci` and `npm run build`. [Studio screenshots and browser checks](docs/studio-qa.md) Runtime graphics use Three.js. The command dialog uses shadcn/ui, Radix and Motion for React.

## Run with Docker

From the repository root:

```sh
docker compose up
```

Open **http://localhost:3000/** and grant microphone access. The first build fetches the pinned Python dependencies and checksum-verified speech recognition and lesson dictation models (about 272 MB total). Leave the terminal running. On subsequent runs use the built image. Stop with `docker compose down`. No API keys or .env file are required. Host 3000 maps to container port 8000. If that host port is occupied, change only the left side of the mapping and open that new URL. Browser-stored lessons are scoped to the origin.

On Windows with Python 3.11, `powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1` installs a project-local environment, obtains the models, and starts the same app on localhost. First setup needs internet. Desktop Chromium is the primary target. A phone accessing a remote host needs HTTPS for microphone access. The operating system and browser may each request mic permission.

## Try it

Start the sample. After four groups are confirmed, hear the fifth, stop and reopen. Ask **“Where was I?”** The response identifies group four as confirmed and group five as last played. The learner checks their yarn and asks for a repeat. [Reviewer walkthrough](docs/reviewer.md)

## Implementation

- Browser ES modules manage practice, teacher recording, consent, audio playback and local revisions. IndexedDB stores clips and progress in the current browser profile. The English sample and bilingual spoken replies are pre-rendered and bundled. The recorder accepts up to three minutes of audio and proposes one to six steps. The fast review uses pauses; optional English/Hindi captions use local multilingual Whisper. Other languages can keep the original audio with editable cuts and teacher-written text. Confirming a step plays the next teacher instruction immediately. A status request speaks the saved checkpoints in full sentences.
- FastAPI and Uvicorn serve the UI and `/ws/commands`. Vosk transcribes incoming 16 kHz PCM in memory in the selected English or Hindi configuration. Silence, an unclear utterance and a negated completion must leave the place unchanged. The listening language can be changed during practice. Unclear real speech may be rechecked against the local multilingual model when it is warm and available. A recovered completion request asks for confirmation. ASR accuracy depends on the speaker, mic and background.
- `/healthz` reports process health. `/readyz` reports model availability. On a hosted copy microphone audio travels to that host for recognition; submitting a continuous take sends its audio to this app host for in-memory draft analysis, and creating a learner link uploads the saved lesson recordings to this host. Personal progress and teacher notes stay in the browser. Clearing browser data clears locally saved work.
- From a fresh checkout run `npm test` for deterministic state/intent checks. The GitHub Actions workflow additionally builds the container and verifies that the home page, sample clip and recognition models are accessible. The authoritative record of locally executed tests is in the project tracker and evidence directory.
- The app uses no external inference API. Hosting, bandwidth and installation downloads still carry operational costs. An unrecognised command can be retried or entered with the corresponding control.

See [model details](server/MODELS.md), [audio attribution](CREDITS.md) and the [parent tracker](./02%20-%20Product%20Specification%20and%20Submission%20Checklist.md).

## Record a lesson and give it to learners

1. Open **Record a lesson** from Home. Choose the language and speak your whole explanation, upload one audio file, or try the English sample. Each take can run up to three minutes.
2. Preview the suggested steps. Correct wording, move a boundary, split at the playhead, or join neighboring steps. Give the lesson a name and publish when the audio and cuts are right. The learner will hear the corresponding portions of your recording.
3. Under **Edit an existing lesson**, for a hand movement that needs a demonstration, expand **Add a demonstration** for that group. Record with the camera or choose an MP4 or WebM up to 8 MiB. Preview the take and choose **Use this demonstration**. **Publish lesson** saves the revision on this device.
4. Choose **Share saved lesson** and **Create learner link**. This uploads the selected revision. Anyone with the link can open the recordings. Learner progress and teacher observations are excluded. A later edit can be shared as a new version.
5. The learner opens the link and selects **Open lesson**, then **Start practice**. At a group with a demonstration, choose **Watch demonstration** or say “show me” while listening. Closing the clip returns to the same group. Opening the same link again selects the saved lesson and its existing progress for that learner.
6. Other devices need an address that reaches the same running app. Use HTTPS for microphone and camera access on phones. For a file handoff, choose **Download lesson package** with the progress box clear, send the file, and import it in the learner’s Workshop tools.

Shared lessons persist in the Compose volume `shared-lessons`. With the native server, the default location is `.shared-lessons/`. Each link opens a fixed revision. Clearing local browser storage removes that device’s practice history. A new link import starts a fresh attempt.

## Workshop tools

Open **Workshop tools** on Home to work with multiple local learners and motifs. Each learner has independent progress. A teacher can add an observation after inspecting a physical sample; observations are stored separately from learner confirmations. Search lessons, review revision history, test a personal command phrase, and export or import a portable lesson package. Including a learner's progress in an export is an explicit choice. A damaged saved attempt can be archived to allow a fresh start while preserving the teacher's recordings.

## Submission artifacts and evidence

- [Local demonstration video](release/Talim-Saathi-Demo.mp4) — actual running app with labeled synthesized microphone input.
- [Searchable pitch deck](release/Talim-Saathi-Pitch.pdf) — seven pages.
- [Test results and reproducible commands](docs/validation.md).
- [Exact phase status and items that need the owner](./02%20-%20Product%20Specification%20and%20Submission%20Checklist.md).
