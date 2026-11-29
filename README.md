# Kram Studio

Kram Studio turns hands-on procedures into conversations. Start live voice-and-camera coaching for the selected lesson, or paste a YouTube tutorial and practise its steps in your own language. The studio remembers the step you last confirmed. The original weaving lessons and paper-dart camera exercise are included as examples.

## Try the studio

1. From the repository root run `docker compose up --build` and open [Kram Studio](http://localhost:3000/). The first build requires internet. New learners start with **Fold a paper dart**. Returning learners see their saved lesson. The studio and manual practice open without credentials.
2. On the home screen, paste a public YouTube link and choose the lesson language. Review the generated steps and timestamps, then save to your library. From the save confirmation you can practise, view the new card, or import another video. Open a saved tutorial card to resume. The same video and language reuse the existing course on this browser. A transcript or subtitle file is also supported.
3. **Start live coaching** opens the selected lesson. In the Live panel, turn on the camera for a local preview and the microphone for an input meter. Allow each device in your browser. Press **Start live coaching** to share your selected inputs with the coach. Starting directly requests both devices. Pick a reply language or leave it on Automatic and ask about your work. The coach gives a spoken welcome and displays its answers as text. Use the replay control to hear the completed answer again. The camera and microphone have separate switches. Live coaching and public-video analysis require a supported Google model with quota.
4. With no Google credential you can try manual practice and import a short English transcript containing explicitly stated actions, such as “Fold the paper in half” followed by “Press the crease down.”

For setup, credentials, a learner walkthrough, troubleshooting and release checks, see the [project handoff](PROJECT_HANDOFF.md).

## Learner studio

Open [the learner studio](http://127.0.0.1:3000/) or [go directly to the Hindi plain-weave lesson](http://127.0.0.1:3000/?course=hi-plain-weave). The Hindi exercise teaches two rows of plain weave with paper strips and tape. Its four original recorded steps draw on NIOS Home Science, chapter 24. The other built-in lesson is a six-call knot-pattern exercise. Each learner can switch lessons without losing their place. [NIOS source](https://cdn.nios.ac.in/cms/documents/2020/Jul/01/321-H-Lesson-24.pdf)

Open **Language & voice**, choose your reply language and enable the Gemini coach, then start voice practice. Gemini understands the learner's microphone input and generates the spoken instructions, questions, and progress readbacks. Switch languages on the current step. The three built-in lessons include written steps in English, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi and Urdu. If the key is missing or the service is unavailable, read the steps and use the practice controls. [Coach setup and privacy](docs/learner-coach.md)

The repository includes the built JavaScript, local fonts, icons and artwork under `web/`. Starting the app uses those files directly. Install the build dependencies with `npm ci`. After editing learner JavaScript in `web/`, lesson translations, or components in `ui/`, run `npm run build` to refresh the checked-in bundles. [Studio screenshots and browser checks](docs/studio-qa.md) The Three.js loom, knot trainer and paper-weaving board open in 3D when visible. Drag or use the arrow keys to rotate the model. The command dialog uses shadcn/ui, Radix and Motion for React.

## Paper-dart camera lesson

Open [Fold a paper dart](http://localhost:3000/?course=paper-dart) and practise six folds with a sheet of A4 paper. At the top-corner check, ask “Look at mine” or choose the button. Open the camera, capture a still, review it and choose **Send photo**. Gemini compares the visible folds with the lesson references. Advice appears in the reply box and can be spoken with cloud voice enabled. Photos never advance the checkpoint. The reference examples and manual lesson also work without a key. [Implementation status and acceptance checks](PAPER_DART_IMPLEMENTATION.md)

## Run with Docker

From the repository root:

```sh
docker compose up
```

Open **http://localhost:3000/** and grant microphone access. The first build fetches the pinned Python dependencies and checksum-verified speech recognition and lesson dictation models (about 272 MB total). Leave the terminal running. On subsequent runs use the built image. Stop with `docker compose down`. The main screen and text practice start without a key. Set the server-side `GEMINI_API_KEY` to enable learner voice. Host 3000 maps to container port 8000. If that host port is occupied, change only the left side of the mapping and open that new URL. Browser-stored lessons are scoped to the origin.

On Windows with Python 3.11, `powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1` installs a project-local environment, obtains the models, and starts the same app on localhost. First setup needs internet. Desktop Chromium is the primary target. A phone accessing a remote host needs HTTPS for microphone access. The operating system and browser may each request mic permission.

## Try it

Open the Hindi lesson and try the first instruction. Ask for the same step in another language, or ask what the vertical strips are called. Replaying or translating a step should leave its completion count unchanged.

For the original recovery test, start the knot-pattern sample. After four groups are confirmed, hear the fifth, stop and reopen. Ask **“Where was I?”** The response identifies group four as confirmed and group five as last played. The learner checks their yarn and asks for a repeat. [Reviewer walkthrough](docs/reviewer.md)

## Implementation

- The learner microphone feeds short utterances to the same-origin Gemini gateway. The browser captures sound, detects when an utterance ends, and plays audio returned by the service. The server validates each proposed action and can rotate among up to three private credentials. It respects the provider’s per-model retry windows and caches successfully voiced public lesson steps across restarts. A model, network or quota failure leaves the learner at their saved place.
- IndexedDB stores lessons, practice history and settings. The checkpoint distinguishes the most recently spoken instruction from an instruction read silently. Learners can report a finished step in their own words. Asking to hear the next instruction keeps the previous step open. Undo reverses the most recent step they marked finished. The teacher recorder supports continuous takes, editable steps and optional local transcription.
- `/healthz` reports server health. `/api/learner/coach` reports whether the learner speech provider is configured. `/readyz` reports local acoustic model availability for the existing recording tools. Cloud coaching depends on Google model access and quota.
- Run `npm test` for the deterministic browser logic checks. The [validation record](docs/validation.md) describes simulated and real-provider tests.

See [model details](server/MODELS.md), [audio attribution](CREDITS.md) and the [parent tracker](./02%20-%20Product%20Specification%20and%20Submission%20Checklist.md).

## Existing teacher tools

1. Open the [existing lesson recorder](http://127.0.0.1:3000/#teacher). Choose the language and speak your whole explanation, upload one audio file, or try the English sample. Each take can run up to three minutes.
2. Preview the suggested steps. Correct wording, move a boundary, split at the playhead, or join neighboring steps. Give the lesson a name and publish when the audio and cuts are right. The learner can request API narration for each published step.
3. Under **Edit an existing lesson**, for a hand movement that needs a demonstration, expand **Add a demonstration** for that group. Record with the camera or choose an MP4 or WebM up to 8 MiB. Preview the take and choose **Use this demonstration**. **Publish lesson** saves the revision on this device.
4. Choose **Share saved lesson** and **Create learner link**. This uploads the selected revision. Anyone with the link can open the recordings. Learner progress and teacher observations are excluded. A later edit can be shared as a new version.
5. The learner opens the link and selects **Open lesson**, then **Start practice**. At a group with a demonstration, choose **Watch demonstration** or say “show me” while listening. Closing the clip returns to the same group. Opening the same link again selects the saved lesson and its existing progress for that learner.
6. Other devices need an address that reaches the same running app. Use HTTPS for microphone and camera access on phones. For a file handoff, choose **Download lesson package** with the progress box clear, send the file, and import it in the learner’s Workshop tools.

Shared lessons persist in the Compose volume `shared-lessons`. With the native server, the default location is `.shared-lessons/`. Each link opens a fixed revision. Clearing local browser storage removes that device’s practice history. A new link import starts a fresh attempt.

## Workshop tools

Open the [workshop directly](http://127.0.0.1:3000/workshop.html) to work with multiple local learners and motifs. Each learner has independent progress. A teacher can add an observation after inspecting a physical sample; observations are stored separately from learner confirmations. Search lessons, review revision history, test a personal command phrase, and export or import a portable lesson package. Including a learner's progress in an export is an explicit choice. A damaged saved attempt can be archived to allow a fresh start while preserving the teacher's recordings.

## Submission artifacts and evidence

The video and deck below document the earlier Talim Saathi release. The Kram Studio feature and verification record is [here](LIVE_COACH_AND_YOUTUBE_LESSONS_PROPOSAL.md).

- [Local demonstration video](release/Talim-Saathi-Demo.mp4) — actual running app with labeled synthesized microphone input.
- [Searchable pitch deck](release/Talim-Saathi-Pitch.pdf) — seven pages.
- [Test results and reproducible commands](docs/validation.md).
- [Exact phase status and items that need the owner](./02%20-%20Product%20Specification%20and%20Submission%20Checklist.md).
