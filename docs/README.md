# HunarSetu documentation

| I want to… | Start here |
| --- | --- |
| Run the prototype from a fresh checkout and try a keyless lesson | [Reviewer guide](reviewer.md) |
| Record a lesson, import a tutorial, choose a language, or practise with the camera | [User guide](user-guide.md) |
| Configure credentials, run tests, deploy, or troubleshoot | [Engineering handoff](engineering-handoff.md) |
| Understand progress, microphone audio, photos, and cloud data flows | [Learner coach and media handling](learner-coach.md) |
| Check implementation evidence | [Studio UI checks](studio-qa.md) · [Validation record](validation.md) · [Speech model provenance](../server/MODELS.md) |
| Find the current submission files | [Pitch PDF](../release/HunarSetu-Pitch.pdf) · [PowerPoint](../release/HunarSetu-Pitch.pptx) · [Demo video](../release/HunarSetu-Demo.mp4) · [Recording script](../release/HunarSetu-Demo-Script.md) |

## Project records

The [submission tracker](project/submission-tracker.md) is the parent status file. It records completed work, evidence and remaining submission tasks. The [maintainer checklist](handoff.md) explains how to resume work from it.

- [Hackathon scope and Round 1 context](project/hackathon-scope.md)
- [Product requirements and acceptance criteria](project/product-requirements.md)
- [Live coaching and YouTube implementation record](project/live-coach-and-youtube.md)
- [Paper-plane implementation and verification](project/paper-dart.md)

## Repository layout

| Directory | Contents |
| --- | --- |
| [web/](../web/) | Browser app, bundled lessons, recordings, and built interface assets |
| [ui/](../ui/) | Source for interactive studio components |
| [server/](../server/) | FastAPI service, lesson creation and sharing, and speech and vision integrations |
| [deployment/](../deployment/) · [scripts/](../scripts/) | Hosted profile, local launcher, model setup and build tools |
| [tests/](../tests/) · [evidence/](../evidence/) | Verification code, test fixtures and recorded results |
| [release/](../release/) | Submission downloads and the recording script |