# Talim Saathi · Project handoff

Talim Saathi is a multilingual practice coach for someone learning a hands-on sequence. Its first learner is a carpet-weaving apprentice who may lose their place after an interruption. The app remembers which instruction it presented and which step the learner last marked complete. A paper-dart exercise extends the same workflow with an optional camera check for new workers practising a physical task. The learner confirms completion.

## Start the app

Install Docker with the Compose plugin and Git. From a terminal, run the following commands. A fresh checkout starts with the bundled lessons and button controls. No `.env` file or API key is required.

```sh
git clone https://github.com/Immortal-CyberGuy/talim_sathi.git
cd talim_sathi
docker compose up --build
```

Open [the learner home](http://localhost:3000/). Compose maps host port `3000` to port `8000` in the container. The first build needs internet access and downloads roughly 272 MB of speech-model files in addition to image layers. Subsequent starts can reuse the image. `docker compose down` stops the app and preserves its named data volume.

**Windows without Docker.** Install Python 3.11 with the Windows `py` launcher. From the checkout run `powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1`. The launcher prepares `.venv`, installs Python requirements, downloads the pinned models, and serves the app on port 3000. Append `-Port 3001` if that port is occupied. Use the same address and port on return visits to find the same browser progress.

## Try the learner experience

1. Open the English practice lesson and select **Use buttons**. Read the first instruction, “Two red knots.” Select **Finish this step**. The next instruction should appear and step one should be recorded as complete.
2. Replay the current instruction, then refresh and resume the same lesson. Check that replaying an instruction leaves the completion count unchanged. The written reply is available in **Talim’s reply**.
3. Open [the Hindi paper-weaving lesson](http://localhost:3000/?course=hi-plain-weave) for a second complete example. The English and Hindi weaving lessons contain six knot groups and four paper-weaving steps respectively. The interface offers eleven written languages. The lesson viewer uses matching still images when interactive 3D is unavailable.
4. With a working Gemini key, open **Language & voice**, select a reply language and enable Google processing. Enable **Spoken replies** under **Audio feedback**, start voice practice, and allow microphone access. Try “हो गया, अगला बताओ” after finishing a step, then “अभी पूरा नहीं हुआ, अगला सुनाओ” to preview the following instruction while keeping your checkpoint. **Listen to reply** replays the agent’s reply when audio is available.

## Try the paper-dart camera check

Open [the six-step paper-dart lesson](http://localhost:3000/?course=paper-dart). Place an A4 sheet on a contrasting table with the short edge at the top. Mark the vertical centre crease so it is visible. At step two, fold one top corner and choose **Look at mine**, or say it during voice practice. Open the camera, capture a still and review it. Only **Send photo** shares the selected still with Google through the server. The learner can retake or cancel. A hidden corner should prompt a better view. With both corners folded, ask again and inspect how the advice changes. The photo check never marks the work complete. Use **See reference examples** to explore the three illustrated outcomes without a key. Live checks depend on an image-capable Gemini model, an available quota and a permitted camera on localhost or HTTPS.

To check the provider with six independent JPEGs from your own table, run `python scripts/check_dart_photos.py --help`, then supply the folder listed by that command. The script reports the expected and returned state for each file. It explicitly sends the six designated images through the configured service. [Implementation plan and test record](PAPER_DART_IMPLEMENTATION.md)

## Enable cloud voice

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
