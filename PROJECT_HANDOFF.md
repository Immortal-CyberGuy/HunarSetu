# Kram Studio · Project handoff

Kram Studio is a voice-first workspace for learning a hands-on procedure. A learner can turn a public tutorial into a saved lesson, talk with a live visual coach, and resume at their last confirmed step. Existing device data and earlier shared lesson links use the original project identifiers.

## Start the app

Install Docker with the Compose plugin and Git. From a terminal, run the following commands. A fresh checkout starts with the bundled lessons and button controls. No `.env` file or API key is required.

```sh
git clone https://github.com/Immortal-CyberGuy/talim_sathi.git
cd talim_sathi
docker compose up --build
```

Open [the learner home](http://localhost:3000/). Compose maps host port `3000` to port `8000` in the container. The first build needs internet access and downloads roughly 272 MB of speech-model files in addition to image layers. Subsequent starts can reuse the image. `docker compose down` stops the app and preserves its named data volume.

**Windows without Docker.** Install Python 3.11 with the Windows `py` launcher. From the checkout run `powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1`. The launcher prepares `.venv`, installs Python requirements, downloads the pinned models, and serves the app on port 3000. Append `-Port 3001` if that port is occupied. Use the same address and port on return visits to find the same browser progress.

## Find a feature

The header opens Home, Lessons, Practice, Language & voice and Help. Home also links to the recorder, workshop and paper-dart camera exercise. On Lessons, use the filters to locate a saved tutorial or practice already started. Select its card to resume it. [Complete feature guide](README.md)

## Two main workflows

**Import a tutorial.** Paste a public YouTube URL on the home screen, choose the lesson language, then submit. A short public tutorial, a pasted transcript or a subtitle file can supply the source. Review the ordered instructions, materials and source moments before choosing **Save to library**. The success screen offers practice, the library or another import. A tutorial card shows the source thumbnail where available and opens the learner's saved position. A second import leaves the first lesson in the library. Reusing a source in the same language opens its saved version. A separate language can have a separate lesson. The saved lessons and checkpoints belong to the current browser and origin.

**Coach me live.** Select a lesson and open Live coaching. Choose the spoken response language before starting, or let Automatic follow the conversation. Click the camera or microphone control to check that input locally, then approve the browser permission prompt. Moving video and the microphone level meter confirm capture. Starting directly requests both inputs. If you explicitly select inputs first, Start uses that selection. Only a connected coaching session can send media. If Google cannot connect, the local preview and input meter stay available. End, close, or switch away from the page to release both devices. The browser uses a short-lived scoped Google token. The server keeps the permanent key. The coach can use microphone audio and up to one camera frame per second. Its welcome and replies have spoken audio and visible captions. A learner can interrupt, mute, type or replay the last completed audio. The original sound stays in memory for repeated playback, including from the practice reply panel after closing Live. Progress changes require learner intent. Use localhost on the host computer or HTTPS on a phone. If a device reports permission denied, allow Camera or Microphone for the exact site in the browser’s address-bar permissions and retry. If the device is busy, close the application using it and retry that input.

**When regular speech reaches its limit.** The server can read the same written reply using Google's separately available native-audio model on the configured project. It checks the returned transcript against the requested words and checks that the waveform contains speech before serving the recording. The original written reply and checkpoint stay available if both services are unavailable. Replaying audio already received by this browser uses the same clip.

**Credentials and service limits.** Set the server-side `GEMINI_API_KEY` for both features. `KRAM_GEMINI_LIVE_MODEL` selects a supported Live model (default `gemini-3.8-live`); `TALIM_GEMINI_MODEL` selects the existing interpretation and video-analysis model. Check `/api/learner/live` and `/api/tutorials/status` for local configuration. Configuration alone does not verify account entitlement or available quota. A limit on the earlier speech endpoint may differ from Live or tutorial analysis. Respect a provider retry time and keep using saved lessons and manual controls.

For phased implementation status, limitations, and verification evidence see the [delivery record](LIVE_COACH_AND_YOUTUBE_LESSONS_PROPOSAL.md).

## Try the learner experience

1. Open [the English knot practice lesson](http://localhost:3000/?course=knot-practice) and select **Use buttons**. Read the first instruction, “Two red knots.” Select **Finish this step**. The next instruction should appear and step one should be recorded as complete.
2. Replay the current instruction, then refresh and resume the same lesson. Check that replaying an instruction leaves the completion count unchanged. The written reply is available in the coach reply panel.
3. Open [the Hindi paper-weaving lesson](http://localhost:3000/?course=hi-plain-weave) for a second complete example. The English and Hindi weaving lessons contain six knot groups and four paper-weaving steps respectively. The interface offers eleven written languages. The lesson viewer uses matching still images when interactive 3D is unavailable.
4. With a working Gemini key, open **Language & voice**, select a reply language and enable Google processing. Enable **Spoken replies** under **Audio feedback**, start voice practice, and allow microphone access. Try “हो गया, अगला बताओ” after finishing a step, then “अभी पूरा नहीं हुआ, अगला सुनाओ” to preview the following instruction while keeping your checkpoint. **Listen to reply** replays the agent’s reply when audio is available.

## Try the paper-dart camera check

Open [the six-step paper-dart lesson](http://localhost:3000/?course=paper-dart). Place an A4 sheet on a contrasting table with the short edge at the top. Mark the vertical centre crease so it is visible. At step two, fold one top corner and choose **Look at mine**, or say it during voice practice. Open the camera, capture a still and review it. Only **Send photo** shares the selected still with Google through the server. The learner can retake or cancel. A hidden corner should prompt a better view. With both corners folded, ask again and inspect how the advice changes. The photo check never marks the work complete. Use **See reference examples** to explore the three illustrated outcomes without a key. Live checks depend on an image-capable Gemini model, an available quota and a permitted camera on localhost or HTTPS.

To check the provider with six independent JPEGs from your own table, run `python scripts/check_dart_photos.py --help`, then supply the folder listed by that command. The script reports the expected and returned state for each file. It explicitly sends the six designated images through the configured service. [Implementation plan and test record](PAPER_DART_IMPLEMENTATION.md)

## Configure the cloud services

Create `.env` beside `docker-compose.yml` by copying `.env.example` on a fresh checkout. If `.env` exists, edit that file. Supply a Gemini API key with access to the configured models. Keep credentials on the server and out of Git.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Primary Google Gemini key for learner speech interpretation, spoken replies and the optional paper-dart photo check. `GOOGLE_API_KEY` is an accepted alternative. |
| `GEMINI_API_KEY_2`, `GEMINI_API_KEY_3` | Optional additional keys. The server cycles through up to three distinct credentials. Google applies quotas per project, so keys from the same project share their allowance. |
| `TALIM_GEMINI_MODEL` | Optional preferred model for understanding the learner’s request. Keep the shipped default unless the deployment requires a different available model. |

After editing `.env`, run `docker compose up -d --force-recreate app`. For a native run, press Ctrl+C and restart the launcher. Environment variables already set in the native shell take precedence over the project file. Learner listening and speaking require internet access, consent and service availability. Depending on the request, the backend sends Google the learner’s utterance, lesson context, checkpoint and reply language. The consent flow and data details are described in the [learner coach guide](docs/learner-coach.md).

## Lessons, sharing and persistence

The [teacher studio](http://localhost:3000/#teacher) accepts a continuous recording or audio upload of up to three minutes. The teacher reviews the draft steps, edits captions and boundaries, and publishes a revision. A step can also include a short MP4 or WebM demonstration up to 8 MiB. To give another learner access, open the saved lesson and choose **Create learner link**. Test that link from a second browser. Anyone who has the link can open the shared lesson and its media.

Browser storage holds learner checkpoints, local drafts and media for that browser profile and origin. Clearing site data can remove them. [The workshop](http://localhost:3000/workshop.html) provides lesson export and import. Docker’s `shared-lessons` volume stores shared revisions and the reusable public lesson narration cache. For native deployments, shared data defaults to `.shared-lessons` and the server accepts a `TALIM_LESSON_DIR` override. Back up this server data separately from browser exports. For phone testing, use a reachable HTTPS deployment so shared links resolve on the phone and the browser can grant microphone access.

## Maintain and verify

| Area | Starting point |
| --- | --- |
| Learner flows, language and checkpoints | `web/app.js`, `web/learner-*`, `web/core.js` |
| Visual components and bundled assets | `ui/`, `web/ui-dist/` |
| API, voice interpretation and narration cache | `server/app.py`, `server/learner_coach.py`, `server/narration_cache.py` |
| Teacher drafting and lesson sharing | `server/lesson_drafting.py`, `server/lesson_sharing.py` |

Install Node.js and npm for frontend development. Run `npm ci`, `npm run build`, and `npm test` from the checkout. Include refreshed tracked assets from `web/ui-dist/` when changing their source. With the Compose app running, run the backend tests with `docker compose exec -T app python -m unittest discover -s tests -p "backend*test.py"`. See [validation](docs/validation.md) for browser checks and the [clean-checkout workflow](.github/workflows/verify.yml) for the Linux Docker smoke test.

| Symptom | First check |
| --- | --- |
| Home fails to open | Run `docker compose ps` and `docker compose logs --tail 80 app`. Check `http://localhost:3000/healthz` for the running server and `/readyz` for the bundled recognition models. |
| Voice is unavailable or quiet | Open `/api/learner/coach` on the same server to check credential configuration. Check consent, mic permission, spoken replies, system output volume, model access and quota. Credential detection alone does not verify a live Google request. The response text and button controls remain available. |
| A second device cannot see a lesson or checkpoint | Open the learner link on a reachable host. A link beginning with `localhost` points to the device opening it. Shared lessons carry the published material; learner checkpoints stay with each browser. |

## Release handoff

The [submission tracker](02%20-%20Product%20Specification%20and%20Submission%20Checklist.md) records remaining owner actions. The repository includes an [earlier demo cut](release/Talim-Saathi-Demo.mp4) and [pitch PDF](release/Talim-Saathi-Pitch.pdf). Review both against the current learner-first experience before submission. The Round 2 hand-in calls for the public GitHub repository, a public or unlisted YouTube demo of up to three minutes, and a text-readable PDF up to 10 MB. A hosted live URL is optional. Verify a fresh clone, remote media links and the final deck before using the portal’s single submission.

## Reproduce the new end-to-end checks

Run `npm test` and `python -m unittest discover -s tests -p "backend*test.py"` in the project environment. Start the application before running the combined browser test. Use a local Playwright installation with Chromium. Existing installations can be selected with `TALIM_PLAYWRIGHT_MODULE` and `TALIM_CHROMIUM`.

- `node tests/studio-tutorial-live.cjs` exercises the production learner UI with controlled provider responses, including source references, a Live tool call, a durable checkpoint and cached re-import. The default base URL is `http://127.0.0.1:3000`. Override it with `TALIM_STUDIO_URL`.
- Set `KRAM_REAL_VIDEO=1` or `KRAM_REAL_LIVE=1` to exercise the respective Google service with this test. Enabling both uses the public tutorial and the configured project's quota.
- `node tests/tutorial-import-browser.cjs` covers the import dialog, supplied captions and editing. `node tests/live-coach-browser.cjs` exercises media, transcripts, permission and quota handling with controlled responses.

With a configured server, run the optional browser rehearsals using `KRAM_REAL_LIBRARY=1` with `node tests/studio-library-imports.cjs`, or `KRAM_REAL_NARRATION=1` with `node tests/studio-spoken-practice.cjs`. The first imports a public shirt-folding tutorial in Hindi and checks its saved card. The second checks Google speech and two replays from the same audio clip. The opt-in `node tests/live-coach-hindi-cloud.cjs` uses a synthetic Hindi microphone recording with the real Google Live service, checks the answer script, and measures audio played in Chrome.

The previous Talim Saathi video and pitch artifacts describe an earlier release. Record the submission demo and export the pitch against the Kram Studio build.
