# HunarSetu

HunarSetu is a voice-first training app for small shops and workshops. An owner records how they do a task or brings a YouTube tutorial. A new worker follows the reviewed lesson, asks questions in their language, and can show the coach their work. If a customer interrupts, HunarSetu remembers both the last instruction played and the last step the worker marked complete.

**[Open HunarSetu](https://hunarsetu-studio.vercel.app/) · [Watch the demo (MP4, 2:24)](release/HunarSetu-Demo.mp4) · [Read the pitch (PDF)](release/HunarSetu-Pitch.pdf)**

## Try a lesson

Start with one A4 sheet. Open **Fold a paper dart → Read & type**, make the centre crease and mark it complete. Refresh in the same browser. The lesson resumes at the two top corners. This works in a fresh checkout without an account or API key. [Open the paper-plane lesson](https://hunarsetu-studio.vercel.app/?course=paper-dart)

| Example | What to try |
| --- | --- |
| **Tie a necktie from YouTube** | Open **Learn from YouTube**, paste a public how-to video and choose **Find the steps**. Review the wording, select **Save to my lessons**, then open the saved card. In a keyless build, paste English instructions under **Use a transcript**. [Four-in-hand tutorial](https://www.youtube.com/watch?v=GkjAuVW7eds) |
| **Hear a Talim weaving call** | Choose **Record a lesson → Try an English sample recording**. Play **Full recording** in *Border practice*, then replay one colour and knot count with **Play step**. Owners can record their own continuous explanation and review the cuts before publishing. [Open the recorder](https://hunarsetu-studio.vercel.app/#teacher) |
| **Check a paper fold** | Choose **Talk with the coach** for a spoken question, or **Show my work** to enable the camera and connect. Show the two corners and ask which one needs adjusting. The worker decides when to mark the step complete. [Open the paper-plane lesson](https://hunarsetu-studio.vercel.app/?course=paper-dart) |

## Run locally

Install Git and Docker with the Compose plugin. From a terminal, run:

```sh
git clone https://github.com/Immortal-CyberGuy/HunarSetu.git
cd HunarSetu
docker compose up --build
```

Open **[localhost:3000](http://localhost:3000/)**. The first build downloads the bundled speech models. Compose serves the app on port 3000 and starts without a `.env` file. Stop it with `docker compose down`. [Windows startup and development setup](docs/engineering-handoff.md#run-the-app)

| Available on a fresh checkout | Requires a server-side Gemini key |
| --- | --- |
| Browse lessons, read steps, save progress, import an English transcript, and record or replay a lesson. | Analyse a YouTube URL directly, ask open-ended questions by voice, hear cloud-generated replies, and use live camera coaching. |

To enable Google features locally, copy `.env.example` to `.env`, set `GEMINI_API_KEY`, then run `docker compose up -d` to apply it. Browser lessons and learner progress belong to the current device and browser profile. For recorded lessons, the hosted app supports file transfer and Docker also supports shareable learner links. [Environment template](.env.example) · [Services and data](docs/engineering-handoff.md#credentials-services-and-data)

## Submission and documentation

| Looking for | Open |
| --- | --- |
| Judge’s walkthrough and clean-start verification | [Reviewer guide](docs/reviewer.md) · [Docker verification runs](https://github.com/Immortal-CyberGuy/HunarSetu/actions/workflows/verify.yml) |
| Presentation and recording material | [Submission PDF](release/HunarSetu-Pitch.pdf) · [Editable PowerPoint](release/HunarSetu-Pitch.pptx) · [Timed walkthrough script](release/HunarSetu-Demo-Script.md) |
| Languages, teaching, camera, or sharing | [User guide](docs/user-guide.md) |
| Architecture, tests, deployment, and project records | [Documentation index](docs/README.md) · [Submission tracker](docs/project/submission-tracker.md) |

<details>
<summary>Preview the learner interface</summary>

<img src="evidence/learner-practice.png" alt="HunarSetu paper-plane practice screen showing a lesson step and practice controls" width="680">

</details>

Built with FastAPI, browser JavaScript, React, Three.js, and Google Gemini. [Media and software credits](CREDITS.md)