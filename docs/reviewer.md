# Review HunarSetu

HunarSetu helps shop owners turn a routine into a lesson that a new worker can follow at the counter. A learner can read each step, ask the coach a question or show their work on camera.

[Open the live app](https://hunarsetu-studio.vercel.app/) · [Pitch deck (PDF)](../release/HunarSetu-Pitch.pdf) · [Recorded demo (MP4)](../release/HunarSetu-Demo.mp4) · [Walkthrough script](../release/HunarSetu-Demo-Script.md)

## Start a clean checkout

From the repository root, run:

```sh
docker compose up --build
```

Open the [local app on port 3000](http://localhost:3000/). The home screen reads **Teach a new teammate how your shop works.** Compose publishes container port 8000 on host port 3000. A clean checkout starts without a `.env` file or keys. Allow internet access for the initial build to fetch dependencies and speech models.

## Three things to try without keys

| Try | What to do | What to look for |
| --- | --- | --- |
| Resume a paper plane | Open **Browse lessons → Fold a paper dart → Read & type**. Make the centre crease, mark the step complete, then refresh and reopen the lesson in the same browser. | Practice resumes with the two top corners. The learner’s confirmation is saved between sessions. |
| Make a lesson from text | Open **Learn from YouTube → Use a transcript**. Choose English and paste the two lines below. Click **Find the steps → Save to my lessons → View my lessons**. | The review shows two instructions with their source times. The saved lesson opens from the library. |
| Hear the prerecorded Talim example | Open **Record a lesson → Try an English sample recording**. In **Border practice**, play **Full recording**, then **Play step**. Review the cuts and choose **Publish lesson**. | Hear “First, tie two red knots” in the bundled sample. The owner can replay a single call and the published lesson is available to learners in the same browser. |

```text
0:04 Fold the sheet in half.
0:12 Press the crease flat.
```

## Try voice, camera and a public tutorial

The hosted app has a server-side Gemini integration. For these features in a local build, copy [.env.example](../.env.example) to `.env`, set `GEMINI_API_KEY`, and run `docker compose up -d`. Model access and provider quota affect availability.

- **Talk with the coach.** In the paper-plane lesson, start voice practice and enable the microphone. Mark the first fold complete, hear the next instruction, then ask “Where was I?” The reply distinguishes the step you confirmed from the one you last heard.
- **Show my work.** At the second paper fold, choose **Show my work**, enable the camera and microphone, then **Connect to live coach**. Show the corners and ask which should meet the centre crease. End the session to release the devices. Use HTTPS or localhost for browser device access.
- **Learn from YouTube.** Paste the [four-in-hand necktie tutorial](https://www.youtube.com/watch?v=GkjAuVW7eds), choose **Find the steps**, review the wording, and save it to your lessons. The transcript exercise above also works when video analysis is unavailable.

## Sharing and startup evidence

The Vercel deployment transfers recorded lessons between devices through Workshop export and import. Docker also offers published learner links backed by a persistent volume. Reopen the same browser profile and origin to find your local library and checkpoints.

The clean-start workflow builds and runs Compose without secrets, checks HTTP readiness and bundled audio, imports an English transcript, runs backend tests, and exercises bundled speech recognition with container networking disabled. [Latest runs on main](https://github.com/Immortal-CyberGuy/HunarSetu/actions/workflows/verify.yml?query=branch%3Amain) · [Workflow source](../.github/workflows/verify.yml)