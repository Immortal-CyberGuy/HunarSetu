# Try HunarSetu from a clean checkout

From the repository root, run:

```sh
docker compose up --build
```

Open **[HunarSetu on port 3000](http://localhost:3000/)**. The first build downloads the speech models, so allow time and an internet connection. Compose maps host TCP port 3000 to the app on port 8000 inside the container. The first screen reads **Teach a new teammate how your shop works.** You can leave the optional credentials in [.env.example](../.env.example) blank and start with no `.env` file.

## Two minutes with no account or keys

1. Choose **Browse lessons → Fold a paper dart → Read & type**. Make the centre crease and mark step one complete. Refresh and reopen the lesson in this browser. The saved checkpoint takes you back to folding the two top corners. Reading in text mode does not log a spoken instruction.
2. Open **Learn from YouTube** from Home. Choose the transcript option and paste two timestamped lines such as `0:04 Line the box with paper.` and `0:12 Wrap the folded garment.` on separate lines. Generate the steps, inspect them, save the lesson and open it from the library. A public YouTube link on its own requires a configured Google service.
3. To try the owner flow in the Docker build, choose **Record a lesson** on Home and use the included sample. Review the proposed step boundaries and captions before publishing. In **Workshop**, select the published lesson to create a learner link. A second device needs a reachable host to open that link.

## With a server-side Google key

Select a language in **Language & voice**. Open a lesson, choose **Talk with the coach**, consent to using the microphone and start voice practice. In the paper-plane lesson, mark the centre crease complete, hear the instruction about the top corners, and pause. Reopen the lesson and ask “Where was I?” The reply distinguishes the first step marked complete from the second instruction actually played. **Show my work** opens a separate camera and microphone setup. Ending a session releases the devices.

## Startup evidence

The [reviewer startup workflow](../.github/workflows/verify.yml) builds from a GitHub-hosted Ubuntu checkout and starts the app without a secret. It checks the page at port 3000, speech-model readiness, bundled audio, source-linked transcript import, and container tests including recognition with networking disabled.
