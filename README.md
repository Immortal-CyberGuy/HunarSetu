# HunarSetu

HunarSetu helps a small shop or workshop teach a new teammate a hands-on task. An owner can record how they do the job, review the suggested steps and share a lesson link. A learner can bring a YouTube tutorial, practise one instruction at a time and show the coach their work through the camera. The studio remembers which step the learner last heard and which step they actually marked complete.

## Round 2 submission

[Try the public demo](https://hunarsetu-studio.vercel.app/) · [Pitch deck for submission (PDF)](release/HunarSetu-Pitch.pdf) · [Editable PowerPoint](release/HunarSetu-Pitch.pptx) · [Demo video for YouTube (MP4)](release/HunarSetu-Demo.mp4) · [Timed walkthrough script](release/HunarSetu-Demo-Script.md)

To try the public link without an account, open **Browse lessons → Fold a paper dart → Read & type**. Fold an A4 sheet lengthways, reopen it and mark the first step complete. Return in the same browser to pick up with the two top corners. To create a lesson, open **Learn from YouTube**, choose the transcript option, paste a few English instructions, review the steps and save. The [reviewer guide](docs/reviewer.md) also covers the full Docker build.

## Run the app

Install Git and Docker with the Compose plugin. Run these commands in a terminal.

```sh
git clone https://github.com/Immortal-CyberGuy/HunarSetu.git
cd HunarSetu
docker compose up --build
```

Open **[HunarSetu on localhost](http://localhost:3000/)**. No account, API key or `.env` file is required to open the app, browse lessons and practise with buttons. The first build needs internet for Python packages, the base image and approximately 272 MB of checked speech-model downloads. Subsequent starts can reuse the image. `docker compose down` stops the service and keeps the lesson volume. Host port 3000 maps to port 8000 in the container.

**Windows without Docker.** Install Python 3.11 with the Windows `py` launcher, then run the command below from the checkout. It prepares a project-local environment, downloads the same models and serves the app on this computer. Append `-Port 3001` if 3000 is occupied.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```

## Find your way around

HunarSetu uses a light interface in every system theme. On Home, **Record a lesson** opens the recorder and **Browse lessons** opens the library. A packing-counter example shows how a worker can resume after helping a customer. **Learn from YouTube** opens the tutorial importer, and the practice shelf links to lessons already available in the library. Existing progress adds a **Continue your lesson** link.

| Destination | What you can do there |
| --- | --- |
| [Lessons](http://localhost:3000/#lessons) | Browse illustrated cards for built-in lessons and saved tutorials or recordings. Filter by all, saved tutorials or in-progress lessons. A card opens a silent overview with the outcome, source language, materials when known, and a step preview. |
| [Practice](http://localhost:3000/#practice) | Pick a lesson or resume one with a checkpoint. Choose one of the three modes described below. |
| [Language & voice](http://localhost:3000/#settings) | Choose the coach's reply language, check a written example and set speech output for voice practice. The importer separately chooses the saved lesson language. |
| [Practice help](http://localhost:3000/#help) | Compare the three modes, learn how progress works and find privacy information. |
| [Lesson recorder](http://localhost:3000/#teacher) · [Workshop](http://localhost:3000/workshop.html) | Record, review and publish a lesson, manage local learners and share recorded lessons. |

### Choose how to practise

- **Read & type** opens a silent text session. Read the instruction, type questions, and finish steps with buttons. You can opt in to send written questions to Google. Your microphone and camera stay off. An explicitly opened teacher demonstration starts muted.
- **Talk with the coach** uses the microphone for turn-by-turn questions and spoken replies. The screen shows each reply as text. Set **Audio feedback** to text to mute output. If microphone access or the voice service is unavailable, choose **Continue by text**.
- **Show my work** opens Live setup. Enable either device to preview it locally, then connect to send the selected inputs. You can also connect with typing. The Live screen shows its connection state and exact replies. Ending Live releases its devices and connection.

All modes use the same checkpoint for a learner and lesson. Browsing, previewing and returning with Back or refreshing a mode page do not start the microphone, camera or audio. An explicit start or connection is required. Progress records which steps the learner confirmed and which regular practice instructions actually played.

### Choose a first lesson

| Built-in lesson | What to try |
| --- | --- |
| [Fold a paper dart](http://localhost:3000/?course=paper-dart) | Follow six steps with a sheet of A4 paper. At step two use the camera to check the top corners. |
| [Plain weave: your first two rows](http://localhost:3000/?course=hi-plain-weave) | Practise four Hindi instructions with paper strips and tape. Ask what the warp and weft are, then make two rows. The lesson draws on chapter 24 of NIOS Home Science. [Source](https://cdn.nios.ac.in/cms/documents/2020/Jul/01/321-H-Lesson-24.pdf) |
| [First knot pattern](http://localhost:3000/?course=knot-practice) | Follow six short calls for coloured yarn. Mark four complete, hear group five and pause. On return, ask “Where was I?” to recover both the last completed group and the last one played. |

The built-in lessons have step-specific 3D exhibits, including a paper fold, a knot trainer and a plain-weave board. Drag or use the arrow keys to rotate them. Home resets the angle. A still view is available on devices without working WebGL.

## Turn a tutorial into a saved lesson

1. From Home or Lessons, open the tutorial importer. Paste a public link to one YouTube video. Watch, short and share links are supported. Alternatively, paste a transcript or upload a `.srt`, `.vtt` or `.txt` file. The example link lets you try the workflow.
2. Choose the **lesson language** and request the steps. For a video, Gemini analyses narration and demonstrated actions. For a supplied transcript, the importer uses the text and any timestamps you supplied. The review distinguishes supplied captions, interpreted narration and actions shown in the video.
3. Read the draft. Inspect the materials, each instruction, source references and any gaps the importer identified. Follow a timestamp back to the video where available. Edit the title and wording before selecting **Save to library**.
4. From the save confirmation, choose **View lesson** for the silent overview, return to the library or import another tutorial. A saved video gets a library card with a source thumbnail where available. Reimporting the same public video in the same language reuses its saved copy. A different lesson language can have its own copy and progress.

The importer accepts up to **60,000 transcript characters**, **1,500 cues** and **2–24 actionable steps** per generated lesson. If Google cannot open a video, supply its transcript. With no key, the English extractor can keep clear action lines from supplied text. To try that path, select English and paste the following two instructions on separate lines.

```text
Fold the paper in half.
Press the crease down.
```

## Practise by voice, text or buttons

- **Follow the instruction.** Read the source wording, replay it, request a translation or ask the coach to explain a detail. A step can show a translated instruction alongside its original. A teacher’s demonstration opens at the matching step and closes back to the same place.
- **Speak naturally.** With Google processing enabled and microphone access granted, ask “Could you play that again?”, “What does this fold mean?” or “हो गया, अगला बताओ”. The coach can interpret mixed-language requests. The reply appears in text, and spoken feedback can be enabled and replayed. Questions can also be typed.
- **Manage your checkpoint.** “I’ve finished this step” marks it complete. “I haven’t finished, let me hear the next one” previews the next instruction. Ask “Where was I?”, go back, undo a completion, pause or resume. Replaying, translating or looking at a source leaves the completion count intact. A lesson finishes when all distinct steps have been marked complete.
- **Use it without cloud access.** Read the written steps and use the manual controls to move, confirm and resume. The bundled lessons include written steps in eleven languages. Full conversational interpretation and fresh speech synthesis need an available provider.

### Language choices

Each language selector pairs a script badge with native and localized names. The description beneath the selector explains whether the choice affects the coach’s spoken replies or the written tutorial.

| Choice | What it controls |
| --- | --- |
| **Coach reply language** in Language & voice or Live coaching | Choose a named language to keep replies in it, or use **Automatic** to follow the conversation. You can change it during a lesson. The learner interface also follows the effective language. |
| **Lesson language** in the YouTube importer | Controls the written instructions saved in that imported lesson. A Hindi import can come from an English video. Changing the coach’s reply language later preserves the saved source wording. |
| **Recording language** in the teacher recorder | Helps the local drafting tool interpret the teacher’s take. It supports automatic detection, English, Hindi and a pause-based workflow for other languages. |
| **Audio feedback** | Select spoken or text feedback for regular practice. The Live panel has separate microphone and camera switches, reply playback and a visible transcript. |

The learner language choices cover English, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi and Urdu. The bundled lesson texts are curated translations. Imported lessons, live speech and on-demand translations depend on the source and available model.

### Live camera and microphone

Open a lesson from the Library or Practice and choose **Show my work**. Choose **Enable camera** to see the local preview and **Enable microphone** to see the input-level meter. Allow the browser to use each selected device. You can try both controls before connecting to Google.

Choose **Connect to live coach** to share the inputs you enabled. Connecting with both devices off supports typed questions. The coach receives microphone audio and up to one camera frame per second when enabled. Point the camera at the work and ask “My corners look different. Which one should I adjust?” The coach can inspect the current view, read your checkpoint and act on explicit lesson commands. You can mute either device, type, interrupt a reply and replay its audio. Captions remain visible. The browser releases the devices when you end the session, close the panel or leave the page. A provider failure leaves the local device checks available.

**Paper-dart photo check.** At the second step, **Look at mine** offers a separate still-photo workflow. Capture the fold, review it and choose **Send photo**. The server strips metadata and sends the selected image with instructor references for comparison. An obscured fold can prompt a clearer angle. The comparison gives advice while completion remains the learner’s decision. The illustrated reference examples work without a key. [Paper-dart verification](PAPER_DART_IMPLEMENTATION.md)

## Make and share a teacher-recorded lesson

1. Open the teacher recorder. Record a continuous explanation of up to **three minutes**, upload a supported audio file or try the English sample. The local drafting service proposes up to six groups. It can transcribe English and Hindi or split another language at pauses for manual captioning.
2. Preview the take, edit captions, move a boundary, split at the playhead or join neighbouring groups. Name and publish the lesson to save a revision. Under **Edit an existing lesson** you can replace a group recording and optionally record or attach an MP4 or WebM demonstration. Preview the clip before saving.
3. In Workshop, select the lesson and choose **Create learner link**. The server stores that published revision. Anyone with the link and access to the host can open and save it. Progress and inspection notes stay on the learner’s device. Sharing a later revision creates a separate link.
4. For a file handoff, expand **Lesson transfer** in Workshop and choose **Download lesson package** and import the JSON on the other device. Including a learner’s active attempt is an explicit export choice. Workshop transfer supports **one to six** recorded or supported bundled-audio groups, **8 MiB per media item** and **50 MiB per package**. YouTube-derived lessons belong to the local library and use the importer on another device.

Workshop also supports multiple named local learners, search, copying a motif, revision history, teacher inspection notes, checking personal English or Hindi command phrases and archiving a damaged attempt for a fresh start. Each learner has independent progress. Teacher observations are stored separately from learner confirmations.

## Credentials, services and data

To enable Google features, copy `.env.example` to `.env` in the repository root and fill in your server-side credential. Restart the native server or run `docker compose up -d` to apply changes. Keep the credential on the host. [Configuration template](.env.example)

| Variable | Role |
| --- | --- |
| `GEMINI_API_KEY` | Primary server credential for Gemini. `GOOGLE_API_KEY` is also accepted. |
| `GEMINI_API_KEY_2`, `GEMINI_API_KEY_3` | Optional additional credentials. Keys on the same Google project share its quotas. The server respects upstream retry windows. |
| `HUNARSETU_GEMINI_MODEL` | Interpretation, translation and video-analysis model. The repository default is `gemini-3.5-flash-lite`. |
| `HUNARSETU_GEMINI_LIVE_MODEL` | Model for bidirectional voice and vision. The repository default is `gemini-3.8-live`. The Google project must have access to the selected model. |
| `HUNARSETU_LESSON_DIR` | Native-server directory for published lesson revisions and public narration cache. The default is `.shared-lessons/`. Compose mounts the `shared-lessons` volume. |

| Data | Where it goes |
| --- | --- |
| Selected lesson, imported tutorials, practice attempts, local learner profiles, teacher media and settings | Browser storage for the current profile and origin. Use the same protocol, host and port to return to that library. Clearing site data can remove it. Workshop packages can move supported recorded lessons between devices. |
| Regular cloud practice | The server forwards the learner’s short audio turn or typed request, relevant lesson content and practice position to Google. Successful public built-in step narrations can be cached in the server volume. Personal questions and position reports stay out of that disk cache. If standard speech synthesis is unavailable, the server can use its native-audio model to read the written reply and checks the returned transcript and speech signal before playback. |
| Live coaching | The backend issues a short-lived scoped token. The browser connects to Google with the selected camera and microphone inputs. The permanent key stays on the server. Device previews before connecting are local. |
| YouTube analysis and lesson sharing | Google receives the supplied public video reference or transcript when cloud processing is used. The generated tutorial is saved in the learner’s browser. Workshop links publish the explicitly selected recorded revision to the server. |

For a phone or another computer, serve the app from a reachable HTTPS origin. A `localhost` learner link points to the device opening it. The server must be able to reach Google for key-backed features and the browser must be able to reach Google Live for a connected live session. The Windows native launcher binds to loopback. [Voice data flow](docs/learner-coach.md) · [Model provenance](server/MODELS.md)

## Public Vercel deployment

The public deployment runs the same learner interface and a lightweight FastAPI backend. It supports saved practice checkpoints, English transcript import, and recorded lesson drafting from pauses. On this host, recording is limited to two minutes. Review and caption the draft before saving. To hand a recorded lesson to another device, use the Workshop file download and import controls. The Docker build adds bundled English and Hindi transcription models, three-minute recordings and published learner links backed by a persistent volume.

The public deployment has a server-side Gemini credential for voice, live camera coaching and public-video analysis. These features depend on the host’s model access and available quota. A fresh Docker checkout starts without credentials. To deploy the public profile again, install the Vercel CLI and use the following from a Git checkout. The staging command copies only the app sources and public assets into a new or empty directory.

```sh
python scripts/prepare_vercel.py ../hunarsetu-vercel-stage
vercel link --cwd ../hunarsetu-vercel-stage --project hunarsetu
vercel deploy --cwd ../hunarsetu-vercel-stage --prod
```

## Development and verification

The frontend uses browser JavaScript, React-powered studio components, Three.js exhibits, Motion, Radix and a shadcn-style command dialog. The FastAPI application serves both the static learner UI and the API. Esbuild produces the checked-in frontend bundle, so a Docker reviewer can start directly from Git.

| Area | Files |
| --- | --- |
| Learner screens, navigation, lessons and progress | `web/app.js`, `web/hunarsetu-home.js`, `web/core.js`, `web/store.js`, `web/learner-*` |
| Live audio, camera, photo checks and tutorial review | `web/live-coach*.js`, `web/worklet.js`, `web/fold-camera.js`, `web/tutorial-import.js` |
| Coach, media processing and source analysis | `server/learner_coach.py`, `server/live_coach.py`, `server/read_aloud.py`, `server/fold_check.py`, `server/tutorial_import.py` |
| Teacher authoring and transfer | `web/take-composer.js`, `web/workshop.js`, `web/transfer.js`, `server/lesson_drafting.py`, `server/lesson_sharing.py` |
| Visual assets and build | `ui/`, `web/assets/`, `scripts/build-ui.mjs`, `web/ui-dist/` |

Install Node.js and npm for frontend development. From the repository root, rebuild the tracked assets after editing and run the deterministic suites. The last command needs a running Compose service.

```sh
npm ci
npm run build
npm test
docker compose exec -T app python -m unittest discover -s tests -p "backend*test.py"
```

With the app running and Playwright plus Chromium installed, run the browser checks below. Set `HUNARSETU_PLAYWRIGHT_MODULE` or `HUNARSETU_CHROMIUM` to use an existing installation. The studio tests use loopback by default. `HUNARSETU_STUDIO_URL` selects the local address.

```sh
node tests/studio-ui.cjs
node tests/studio-tutorial-live.cjs
node tests/studio-library-imports.cjs
node tests/live-devices-browser.cjs
```

The default browser rehearsals use controlled provider responses. For an explicit hardware check, set `HUNARSETU_LOCAL_DEVICES=1` and run `node tests/live-local-devices.cjs`. It briefly opens the real camera and microphone locally, blocks external transmission and checks track cleanup. For a real Google rehearsal with synthetic inputs, run `node tests/live-coach-hindi-cloud.cjs` against a configured server. Set `HUNARSETU_TEST_CHART=1` to include a generated visual target. Provider-backed tests consume the configured project’s quota. [Clean-checkout CI](.github/workflows/verify.yml) · [Test and browser evidence](docs/validation.md)

### Troubleshooting

| Symptom | What to check |
| --- | --- |
| Home does not load | Run `docker compose ps` and `docker compose logs --tail 80 app`. Open `/healthz` for the server and `/readyz` for local model readiness. If port 3000 is occupied, change the host side of the Compose port mapping. |
| Camera or mic stays off | Use localhost or HTTPS. Check Camera and Microphone permissions for the exact site in both the browser and the operating system. Close another application holding the device and retry the affected switch. The preview and input meter work before connecting to Google. |
| The coach’s reply is visible but silent | Check spoken feedback for regular practice, speaker volume and browser playback permission. Use the reply playback control. If synthesis is unavailable, continue from the written reply and saved checkpoint. |
| Cloud coaching or a video import is unavailable | Inspect `/api/learner/coach`, `/api/learner/live` and `/api/tutorials/status` for server configuration. An account still needs model access and available quota. Observe the reported retry time. Supplied English action lines and manual practice remain available. |
| A lesson appears missing on another device | Reopen the same browser profile and origin. For a recorded lesson, import its package or open its published learner link on the reachable host. For a saved YouTube tutorial, import the source in that browser. |

## Project handoff and submission materials

The [project handoff](PROJECT_HANDOFF.md) has setup and reviewer walkthroughs. The [HunarSetu delivery record](LIVE_COACH_AND_YOUTUBE_LESSONS_PROPOSAL.md) covers the live coach and tutorial importer. See also the [reviewer exercise](docs/reviewer.md), [studio UI checks](docs/studio-qa.md) and [media credits](CREDITS.md).

Use the HunarSetu deck and demo linked above for Round 2. The [submission tracker](02%20-%20Product%20Specification%20and%20Submission%20Checklist.md) records the deliverables, checks and remaining portal actions.
