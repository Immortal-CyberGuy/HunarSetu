# Kram Studio | Hackathon scope and current status

**Planning snapshot · 29 November 2026 · Scaler × Wispr Flow, India Runs on Voice**

Shubham is building Kram Studio for Round 2. A learner can bring a YouTube tutorial, review the steps, and practise with a live multilingual voice and camera coach. The first weaving lesson remains available alongside the paper-dart demo. [Current implementation and release record](LIVE_COACH_AND_YOUTUBE_LESSONS_PROPOSAL.md). CodeBlooded has completed Round 1, all three activities passed, and the signed-in dashboard has unlocked Round 2. The submission form last showed **0 of 3 required items**. The learner opens a practice library with independent checkpoints, asks for help in their preferred language, and can enable Gemini for spoken turns. The built-in library contains the original six knot calls, a four-step Hindi plain-weave exercise adapted from NIOS and a six-step paper-dart training demo with a voice-initiated camera check. Each has written instructions in 11 languages. The earlier teacher recording workflow remains accessible by direct route. See the [current build tracker](02%20-%20Product%20Specification%20and%20Submission%20Checklist.md). Ten fresh-tab trials restored four groups confirmed and five played. The combined audio-failure stress test and post-reopen live microphone rehearsal still need a clean pass. Linux Docker startup was verified on GitHub. Field testing with a trainee and their own phone is still open. [Release validation](docs/validation.md) and [studio interface checks](docs/studio-qa.md) record the results.

## The event and the decision

The hackathon asks builders to make the main task in a product for India possible through spoken input. The signed-in Round 2 brief lets each team choose a real problem and one theme. An earlier public schedule described a common problem statement. The instructions Shubham actually received on 27 November explicitly give the team the choice.

| Submission field | Current decision |
|---|---|
| Registered team | CodeBlooded. The dashboard shows Shubham Garg as owner and three joined members on a locked roster. |
| Actual build capacity | Shubham is the sole builder. The schedule, testing and packaging assume one person. A single member can submit for the team. |
| Project name | Kram Studio |
| This build is | An extension of my Round 1 idea |
| Planned Round 2 theme | Livelihoods and small business. The buyer is a small workshop owner training new workers in a repeated manual task. The paper dart demonstrates a visual checkpoint that a judge can reproduce. |
| State | Enter the state where Shubham or the team is based, following the dashboard wording. This field still needs the actual value. Srinagar describes the user's setting. |
| Product decision | Guide people through practical tasks by voice. The coach can inspect the current work, explain a source-linked step and recover the learner’s confirmed place after an interruption. |

The five available themes are public infrastructure and civic services, healthcare access, inclusive education, livelihoods and small business, and everyday access for all. The dashboard records the 25 November masterclass as missed and Round 2 as unlocked.

## Rounds and current position

| Round | What happens | Status and dates shown to the team |
|---|---|---|
| 1 · Online warm-up | One team response per activity. The Idea identifies a user and problem, the Prompt specifies a working prototype, and Impact defines beneficiaries, measurement and risk. | **Complete.** Idea done, Prompt passed, Impact passed. The signed-in screens displayed 29 Nov as the activity deadline. Completion unlocked Round 2. Round 1 carries zero Round 2 points. |
| 2 · Online prototype | Show one complete task performed through voice. Submit runnable public code, a short YouTube demo and a text-readable PDF deck. A live deployment is optional. | **Open 27–30 Nov. Submit by 30 Nov at 11:59 pm as displayed.** Plan in India local time and leave a buffer. The shortlist is scheduled for **2 Dec**. |
| 3 · On-campus finale | Shortlisted teams build further and demonstrate in person. The announced venue is Scaler's campus in Bengaluru. | **13 Dec**, contingent on being shortlisted. Follow the finalist instructions for the on-site deliverables. |

The organizers announced a ₹30 lakh pool across 15 prize-winning teams and a planned 1,000-team finale. Those figures apply to the overall competition. A reliable Round 2 acceptance rate or scoring breakdown has not been established. [Organizer launch announcement](https://www.business-standard.com/content/press-releases-ani/scaler-and-wispr-flow-launch-india-runs-on-voice-a-nationwide-hackathon-to-build-voice-first-solutions-for-bharat-126111800911_1.html)

## What Round 1 established

- **Idea.** During practice, an apprentice may hear the next colour and knot count before being interrupted. A teacher's recorded calls can be replayed while both hands remain at the loom. A learner can also tell the app which group they finished.
- **Builder prompt.** One six-group practice pattern, teacher-recorded clips, a ready-to-use example, Hindi and English command variants, spoken feedback, correction of mistakes, and progress that survives closing the app. The reference scenario ends with group four confirmed and group five last played.
- **Impact.** The proposed pilot is 12 apprentices and two master weavers. The proposed test compares a normal recording with Talim Saathi after an interruption. The target is at least 10 of 12 apprentices resuming at the correct knot without prompting, with more correct restarts than the comparison. This is a planned study. No participant recruitment, adoption, or measured improvement is established by these documents.
- **Main limitation.** The app can remember a learner's confirmation. Only the learner or teacher can check the actual yarn. The product must make this distinction clear in its spoken wording.

## Why this project

Kashmiri carpet-weaving fieldwork documents reading talim instructions aloud, and craft documentation records a spoken acknowledgement after work is done. Individual practice with a recorded teacher is our product proposal. Published prior work already describes narrating carpet instructions in Kashmiri and English. The contribution we intend to demonstrate is accurate recovery during practice with separate records of playback and learner confirmation. [Field research](https://www.sciencedirect.com/science/article/pii/S1389041717301808) · [Craft documentation](https://gaatha.org/Craft-of-India/study-srinagar-carpet-craft/) · [J&K innovation record](https://www.jkinnovation.in/views/MzA2Nzk5NA%3D%3D)

The public event projects reviewed on 27 November included tiffin order managers and shop ledgers. Maag already describes spoken output and pay records for Solapur powerloom workers. Its task differs from practising an individual knot pattern. These public repositories describe participants' work, and their judging outcomes were unknown at the time of this snapshot. [Maag](https://github.com/varunb1996/Maag) · [DabbaBol](https://github.com/Akshit-Singh-00/DabbaBol)

## What is still open

Every Round 2 deliverable is pending verification. The public repository URL, runnable container, microphone tests, measured results, final PDF and YouTube URL are still to be supplied. Optional hosting and any future pilot are separate decisions. The dashboard is the source of truth for the submission status and deadline.

Start with the end-to-end acceptance test in the companion specification. A fresh reviewer should be able to speak, close the app and recover their confirmed place without receiving credentials from the team. The solo work sequence, feature coverage, evidence to collect, deck outline and final sign-off list are in [Product Specification and Submission Checklist](./02%20-%20Product%20Specification%20and%20Submission%20Checklist.md).

[Participant dashboard](https://hackos.scaler.com/wispr/dashboard.html) · [Event page](https://hackos.scaler.com/wispr/)