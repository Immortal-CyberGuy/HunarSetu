# Engineering handoff

Use this guide for local development, hosted configuration, deployment and verification. For a first run, follow the [reviewer guide](reviewer.md). For a feature walkthrough, see the [user guide](user-guide.md).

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

## Credentials, services and data

To enable Google features, copy `.env.example` to `.env` in the repository root and fill in your server-side credential. Restart the native server or run `docker compose up -d` to apply changes. Keep the credential on the host. [Configuration template](../.env.example)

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

For a phone or another computer, serve the app from a reachable HTTPS origin. A `localhost` learner link points to the device opening it. The server must be able to reach Google for key-backed features and the browser must be able to reach Google Live for a connected live session. The Windows native launcher binds to loopback. [Voice data flow](learner-coach.md) · [Model provenance](../server/MODELS.md)

Docker keeps published lesson revisions and reusable public narration in its named volume. Back up this data separately from workshop files exported from the browser. Existing browser data and older shared links retain their original storage identifiers.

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

The default browser rehearsals use controlled provider responses. For an explicit hardware check, set `HUNARSETU_LOCAL_DEVICES=1` and run `node tests/live-local-devices.cjs`. It briefly opens the real camera and microphone locally, blocks external transmission and checks track cleanup. For a real Google rehearsal with synthetic inputs, run `node tests/live-coach-hindi-cloud.cjs` against a configured server. Set `HUNARSETU_TEST_CHART=1` to include a generated visual target. Provider-backed tests consume the configured project’s quota. [Clean-checkout CI](../.github/workflows/verify.yml) · [Test and browser evidence](validation.md)

### Troubleshooting

| Symptom | What to check |
| --- | --- |
| Home does not load | Run `docker compose ps` and `docker compose logs --tail 80 app`. Open `/healthz` for the server and `/readyz` for local model readiness. If port 3000 is occupied, change the host side of the Compose port mapping. |
| Camera or mic stays off | Use localhost or HTTPS. Check Camera and Microphone permissions for the exact site in both the browser and the operating system. Close another application holding the device and retry the affected switch. The preview and input meter work before connecting to Google. |
| The coach’s reply is visible but silent | Check spoken feedback for regular practice, speaker volume and browser playback permission. Use the reply playback control. If synthesis is unavailable, continue from the written reply and saved checkpoint. |
| Cloud coaching or a video import is unavailable | Inspect `/api/learner/coach`, `/api/learner/live` and `/api/tutorials/status` for server configuration. An account still needs model access and available quota. Observe the reported retry time. Supplied English action lines and manual practice remain available. |
| A lesson appears missing on another device | Reopen the same browser profile and origin. For a recorded lesson, import its package or open its published learner link on the reachable host. For a saved YouTube tutorial, import the source in that browser. |

## Try the paper-dart camera check

Open [the six-step paper-dart lesson](http://localhost:3000/?course=paper-dart). Place an A4 sheet on a contrasting table with the short edge at the top. Mark the vertical centre crease so it is visible. At step two, fold one top corner and choose **Look at mine**, or say it during voice practice. Open the camera, capture a still and review it. Only **Send photo** shares the selected still with Google through the server. The learner can retake or cancel. A hidden corner should prompt a better view. With both corners folded, ask again and inspect how the advice changes. The photo check never marks the work complete. Use **See reference examples** to explore the three illustrated outcomes without a key. Live checks depend on an image-capable Gemini model, an available quota and a permitted camera on localhost or HTTPS.

To check the provider with six independent JPEGs from your own table, run `python scripts/check_dart_photos.py --help`, then supply the folder listed by that command. The script reports the expected and returned state for each file. It explicitly sends the six designated images through the configured service. [Implementation plan and test record](project/paper-dart.md)

## Additional end-to-end checks

Run `npm test` and `python -m unittest discover -s tests -p "backend*test.py"` in the project environment. Start the application before running the combined browser test. Use a local Playwright installation with Chromium. Existing installations can be selected with `HUNARSETU_PLAYWRIGHT_MODULE` and `HUNARSETU_CHROMIUM`.

- `node tests/studio-tutorial-live.cjs` exercises the production learner UI with controlled provider responses, including source references, a Live tool call, a durable checkpoint and cached re-import. The default base URL is `http://127.0.0.1:3000`. Override it with `HUNARSETU_STUDIO_URL`.
- Set `HUNARSETU_REAL_VIDEO=1` or `HUNARSETU_REAL_LIVE=1` to exercise the respective Google service with this test. Enabling both uses the public tutorial and the configured project's quota.
- `node tests/tutorial-import-browser.cjs` covers the import dialog, supplied captions and editing. `node tests/live-coach-browser.cjs` exercises media, transcripts, permission and quota handling with controlled responses.

With a configured server, run the optional browser rehearsals using `HUNARSETU_REAL_LIBRARY=1` with `node tests/studio-library-imports.cjs`, or `HUNARSETU_REAL_NARRATION=1` with `node tests/studio-spoken-practice.cjs`. The first imports a public shirt-folding tutorial in Hindi and checks its saved card. The second checks Google speech and two replays from the same audio clip. The opt-in `node tests/live-coach-hindi-cloud.cjs` uses a synthetic Hindi microphone recording with the real Google Live service, checks the answer script, and measures audio played in Chrome.
