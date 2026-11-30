# Kram Studio | Product specification and Round 2 submission checklist

**Owner and sole builder:** Shubham Garg · **Registered team:** CodeBlooded · **Planned Round 2 track:** Livelihoods and small business · **Submission deadline:** 30 November 2026, 11:59 pm as displayed on the dashboard.

**Status:** Local release built and tested. Open the parent tracker below for current release and publication status. Checkboxes are submission evidence gates. Tick one only after recording the result or opening the finished artifact. Sections 1–8 define the product we intend to deliver, section 9 gives the solo work order, and sections 10–12 cover the actual submission. Product targets below are our decisions. The official limits are identified separately.

The [paper-dart implementation and live-check record](PAPER_DART_IMPLEMENTATION.md) tracks the new workshop training demonstration. No change to the event portal has been made.

Earlier API-only learner verification passed 42 JavaScript and 46 backend tests. The production browser AudioWorklet sent synthetic English speech through Gemini and received a Bengali status answer. Real Hindi recognition, Tamil audio generation, per-lesson resume, and mobile Urdu layout were also checked. [Validation and screenshots](docs/validation.md).

## Parent project tracker

**Kram Studio release.** The current feature and verification record covers Google Live voice and camera, YouTube lesson import, and the redesigned 3D learner studio. Keep the demonstration and submitted deck aligned with these working flows. [Release tracker](LIVE_COACH_AND_YOUTUBE_LESSONS_PROPOSAL.md).

**29 November 2026 · Default 3D and Gemini quota handling.** The loom and both lesson studies become interactive on their own screens. The server supports three credential slots, shares cooldowns across them, and reuses public instruction audio after restart. [Voice configuration and limits](docs/learner-coach.md) · [Studio verification](docs/studio-qa.md).

**29 November 2026 · Readable and audible coach replies.** Practice displays the coach’s reply alongside a playback control. Spoken replies use Gemini Flash-Lite TTS with the existing Google key and can fall back to Flash TTS. [Learner coach behavior](docs/learner-coach.md).

**29 November 2026 · Conversational learner controls.** The coach distinguishes reporting a finished step, hearing the next instruction and asking to repeat or explain. The learner can answer a clarification in their own words or change the request. Reading ahead preserves unfinished work. [Turn behavior](docs/learner-coach.md).

**29 November 2026 · Interactive learner visuals.** The home screen has a rotatable tabletop loom. Each of the six knot calls and four Hindi paper-weaving steps has a matching 3D model and still image. Learners can inspect a step and return to the same place. The studio loads the interactive renderer when a learner opens a model. [Desktop practice](evidence/learner-practice.png) · [Paper-weaving example](evidence/weave-step-two.png).

**29 November 2026 · Learner studio and multilingual coach.** The learner home now opens the lesson library and practice controls. The two included lessons have independent checkpoints and eleven written languages. Every learner listening turn and spoken instruction uses the Gemini API with learner consent. The studio supports text and buttons when the service cannot speak. [Hindi lesson](http://127.0.0.1:3000/?course=hi-plain-weave) · [Coach setup](docs/learner-coach.md). The existing MP4 and pitch deck predate the learner-first redesign.

**28 November 2026 · Teacher recording and conversational practice.** Open [the recorder](http://127.0.0.1:3000/#teacher). One continuous recording or upload becomes up to six editable practice steps. A teacher can publish the original voice and share the reviewed lesson. The learner can make ordinary English and Hindi requests, clarify uncertain completion, and select the listening language during practice. The local pitch PDF reflects this workflow. The existing demo MP4 predates it and needs a new recording before submission. [Release evidence](docs/validation.md).

**29 November 2026 · W12 complete.** The code and [project handoff](PROJECT_HANDOFF.md) are public. A clean Linux runner built the app without credentials, opened the learner home and exercised the bundled speech tools. Next are W13, the current YouTube demo, and W14, the dashboard submission. The workshop pilot is still pending. [Verified build](https://github.com/Immortal-CyberGuy/talim_sathi/actions/runs/46262854367)

[Open the detailed Product Requirements Document](./03%20-%20Talim%20Saathi%20Product%20Requirements%20Document.md) for the approved planning baseline, screens, voice and data contracts, technology choices, acceptance cases, deployment and dependency graph. [Hackathon scope and status](./01%20-%20Hackathon%20Scope%20and%20Current%20Status.md) holds the event context. This parent owns delivery status, decisions, blockers, evidence and submission links.

| ID | Phase / task | Depends on | Status | Evidence or next action |
|---|---|---|---|---|
| W01 | P0 · Freeze sample and acceptance scene | Start | Verified | Six-group original illustrative pattern; 40 generated WAVs validated. See scripts/generate_audio.py and CREDITS.md. |
| W02 | P1 · Compose shell and first load | W01 | Implemented | Dockerfile and Compose map 3000 to 8000. Home and health served by native Python. Clean Docker start pending. |
| W03 | P1 · Real speech feasibility | W02 | Verified locally | English fixture done/status/repeat/back/undo alternatives transcribed; negative retained. Only limited Hindi fixture success. See server/MODELS.md. |
| W04 | P2 · Progress model and store | W01 | Verified | 13 state/phrase/library tests plus Chromium IndexedDB compare-and-swap and profile isolation checks. |
| W05 | P2 · Playback and recovery | W02, W04 | Verified | Chromium reload restored 4 confirmed / 5 played; repeat, correction and review preserve the right group. |
| W06 | P2 · Integrate spoken commands | W03, W05 | Verified with recorded speech | evidence/voice-recovery.json and evidence/native-microphone.json; test input was synthesized, original UI/worklet/decoder. |
| W07 | P3 · Teacher recording and revisions | W02, W04 | Verified | Chromium recorded/previewed fake-device teacher audio, saved a replacement and preserved the prior attempt revision. |
| W08 | P3 · Languages and accessibility | W06 | Verified with limitations | Hindi/English UI and responses plus keyboard, zoom and 375px layout tested. server/SPEECH_TESTS.md records weaker Hindi recognition. |
| W09 | P3 · Failure handling | W05, W06, W07 | Verified in targeted cases | Tested denied microphone and storage, writer conflict, failed media, and a quota failure during practice. Explicit temporary continuation preserved the last saved checkpoint. Reopening restored the durable one-confirmed/two-played state. See [release validation](docs/validation.md). |
| W10 | P4 · Verify clean release build | W06, W07, W08, W09 | Native verified; Docker CI pending | See [release validation](docs/validation.md) for current JavaScript and Python suite counts. Compose config validated. Loopback-only ASR passed; decoder timing in evidence/decoder-latency.json. |
| W11 | P4 · Impact evidence and launch narrative | W01, W06 | Engineering evidence ready; pilot pending | Software recovery proven with recorded input. Real apprentice comparison, physical observation and market adoption remain prospective. |
| W12 | P5 · Public release candidate | W10 | Complete | Public [source revision](https://github.com/Immortal-CyberGuy/talim_sathi/commit/f58087c709d090fffd2b6d387d6872532b9020f4) and [successful Linux Docker verification](https://github.com/Immortal-CyberGuy/talim_sathi/actions/runs/46262854367). |
| W13 | P5 · Publish video and export deck | W11, W12 | Local assets verified; YouTube and state pending | Searchable release/Talim-Saathi-Pitch.pdf: 7 pages, 78,819 bytes. release/Talim-Saathi-Demo.mp4: 51.669 s, H.264/AAC, synthesized microphone identified. |
| W14 | P6 · Verify and submit | W12, W13 | Awaiting team account | No public URLs or portal verification. One-time final submission requires team account and actual base state. |

**Update convention.** Move a task through Planned, Ready, In progress, Blocked and Verified as applicable. Record a concrete blocker or a commit, test result, file or URL in the evidence column. Use §12 for final release values and the official checklist in §10 before submission. Update this table at each work session; revise the PRD when the product decision itself changes.

| Date | Decision, blocker or change | Owner and follow-up |
|---|---|---|
| 27 Nov | Documentation baseline created. Plan a single-origin, key-free Docker build with local Vosk recognition on the application host. | Shubham · W03 must establish language coverage and acceptable recognition before advertising it. |
| 27 Nov | Registered team has three members; delivery is scheduled for one builder. Team-base state for the form is still open. | Shubham · enter actual state in W13. |

## Studio redesign and regression testing

| Phase | Status |
|---|---|
| Visual direction and screens | Complete. The five screens share a responsive layout with locally bundled artwork, fonts and icons. Three.js powers the rug and shadcn/ui, Radix and Motion power its separate command guide. |
| Release validation | Eight accessibility scans, 16 screen and width combinations, bilingual dialog, real 3D input, software fallback, master-to-learner sharing, and progress recovery passed. Native audio stress and hardware limits are recorded in [release validation](docs/validation.md). [Studio evidence and screenshots](docs/studio-qa.md). |

## Resume here

**Code and local artifacts:** software phases P0–P5 are implemented and tested to the extent recorded below. **Next external action:** choose the GitHub owner/repository and publish the tested source. Run the included fresh Docker CI before treating the container as verified. Then upload the video, enter the team's true home state, and submit from the registered account. No public submission has been made.

| Product phase | Current evidence | What remains |
|---|---|---|
| P7 · Lessons and pilot | Local library supports search, language and independent short motifs. The workshop displays saved revision history after reload. | Run the teacher and apprentice pilot. |
| P8 · Shared learning | Independent learner × motif progress and teacher observations pass IndexedDB tests. | Feedback on shared devices in the field. |
| P9 · Transfer and aliases | Portable packages retain recorded audio and video. Learner links distribute a saved revision to other browsers. Optional progress remains a file-export choice. | Wider speaker coverage for additional language packs. |
| P10 · Offline and rollout | Both models loaded locally. Positive/negative audio passed with Python external networking blocked. CI also defines an isolated Linux-container check. | Execute the clean Docker job and run a real workshop pilot. |

**Engineering caveat:** Six synthetic English utterances timed at real-time pace gave median decoder-final latency of 1.96 seconds and a slowest of 5.47 seconds. This excludes playback of the app's response. The two-second response goal remains unverified end to end. [Latency measurements](evidence/decoder-latency.json) · [Resume instructions](docs/handoff.md) · [Release evidence](docs/validation.md)

### Master recordings available to learners

| Phase | Status and evidence |
|---|---|
| Master authoring | A master can record and preview an audio call for each group, add a camera demonstration or a short MP4/WebM, and publish the revision on the device. |
| Sharing | From Prepare lesson, choose Share saved lesson and Create learner link. A deliberate upload stores the saved recordings in a persistent volume on the app host. A link contains lesson media only. The file export/import route also works with video. |
| Learner practice | In a separate Chromium profile the learner opened the link, played the recorded material, returned from the video without advancing, and confirmed a group. Reopening the same link reused the local copy and retained progress with the download endpoint blocked. An unavailable link showed recovery guidance. Run `node tests/lesson-sharing.cjs` using the project Python environment and Playwright. |
| Release | The 16 JavaScript and 14 backend tests passed. The workshop regression passed. Repeated close/reopen stress runs on this revision hit a microphone readiness timeout and a spoken-reply timeout. The dedicated learner-link recovery test passed. Cross-profile recording tests used Chromium's simulated camera and microphone. A real phone over shared HTTPS, real speakers in a workshop and a clean Linux Docker run remain open. The local pitch and demo predate this feature. |

## Implementation checkpoint history

- **Fresh-clone rehearsal** — Cloned the committed project into an empty directory, checked for no .env, installed both checksum-pinned models from the verified archive cache, ran loopback-only positive/negative recognition with the existing Python environment, decoded all 40 WAVs and checked the release PDF/MP4. Linux container execution still requires the configured Docker CI.

- **Final local code checkpoint** — bbe6cb648aa5. Source, tests, local MP4 and PDF are committed. Public releases pending.

- **P5 · public release verified.** The [Linux run](https://github.com/Immortal-CyberGuy/talim_sathi/actions/runs/46262854367) built and started the app on port 3000 without a key, checked both bundled audio files and exercised the model in the release image. W13 and W14 cover the demo and portal submission.

- **P4 · integrated release tests passed** — The recorded-input real browser and Vosk flow passed 4 confirmations, reopen, status and repeat. 13 core tests, 9 backend tests and two Chromium suites passed. The human learner comparison and OS-level Docker engine check remain open. See docs/validation.md. Next: local Git checkpoint and review release artifacts.

- **P2–P3 · learner, teacher and workshop flows passed** — Node state tests, Chromium teacher/recovery tests and the real IndexedDB workshop checks passed. Resume W10/W11: run the real-decoder browser video, verify the release deck and assemble the clean checkout. Local fixture success is separate from an artisan pilot.

- **P1 · speech service verified locally** — Both model files are checksum-verified and loaded. Native FastAPI on port 8627 transcribed recorded English commands through the real WebSocket. Compose is configured; Docker-engine verification remains open. Next: verify the full browser recovery and teacher publication paths.

- **P0 · sample complete** — Six original illustrative English calls and 34 bundled Hindi/English replies passed WAV decoding. Resume with W02–W06: connect the recognition service, stored progress and live practice screen.

- **Build started** — Resume from W01–W04: the six-call fixture is defined. Speech service, learner interface and state persistence are in development. No release claims yet.

Updates below identify the last completed work and how to resume.

## 1. Product promise and acceptance scene

A master weaver records the calls for a short practice pattern. At an individual loom, an apprentice repeats a call, confirms a finished group, corrects a mistake and resumes after an interruption by speaking. Ordinary audio playback remembers a position in a recording. Talim Saathi also remembers the learner's explicit confirmation of work.

**The scene the reviewer should be able to reproduce:** Start the sample. Mark groups one through four done. Hear group five, “four blue knots,” and tie two on a practice sample. Close the app. Reopen it and ask, “Where was I?” Hear, “You marked group four complete. Group five was the last call I played.” Say “repeat.” Group five plays again. Inspect the two knots already on the sample, finish the remaining two, and say “done.” Group six starts. The app has no observation of the individual knots. The sample colours and counts are illustrative, and the demo should identify them as such.

**Users.** The apprentice needs eyes-free control while tying. The master needs a quick way to prepare an accurate, reusable lesson in their own words. The reviewer needs one-command startup, an immediately playable sample and a short route to try the interruption scene. A shared production loom has a different coordination problem; design the teaching flow around individual practice.

## 2. Screens and user journeys

| Screen | Required actions and content | Successful outcome |
|---|---|---|
| Home | Offer **Practise** and **Prepare lesson**. Show lesson title, group count, reply language, and whether progress is saved. First use offers a labelled sample. | The reviewer reaches practice with no account, setup wizard or key. A returning learner can resume deliberately. |
| Prepare lesson | List the six groups in order. Record, stop, preview, replace and save a clip for each group. Show which clips are samples and which were recorded by the user. Permit cancellation before replacing saved audio. | The master can record a complete call in Kashmiri or another teaching language, replay exactly what was saved and reuse it after reopening the app. |
| Practice | Provide one large Start/Resume control. Show **Last group you marked complete**, **Last call played**, lesson title and listening/playback state. Show large fallback controls with the same behavior as voice commands. | Once the learner starts and grants microphone access, ordinary practice and recovery can continue by voice. |
| Recovery and completion | On return, restore the lesson and positions. After the last confirmation, speak completion and offer review, undo and a deliberate fresh start. Confirm before clearing a saved attempt. | Reopening, replaying and finishing never silently starts a new attempt. |

**Lesson ownership and shared use.** One device can serve a teacher and one active practice attempt at a time. “Start fresh” explains whose saved place will be cleared. Save edited lessons as a new revision. A learner with an attempt in progress can finish the original six clips. A deliberately started attempt can use the revised clips. If the teacher stops recording partway or denies microphone access, preserve the last saved clip and keep the existing lesson usable.

## 3. Functional requirements and voice behavior

| ID | Feature | Behavior to implement |
|---|---|---|
| F01 | Ready-made lesson | Ship one usable six-group pattern and six short, original or licensed clips. Include a text transcript for each sample. Keep transcripts and calls consistent. Use “illustrative sample” until a qualified teacher has verified the content. |
| F02 | Teacher recordings | Play the teacher's audio verbatim. Preserve local words, accent and rhythm. Preview/replace one group without changing others. Detect an empty recording or unavailable microphone and explain how to retry. |
| F03 | Start and listen | Ask for microphone permission at a deliberate user gesture. Announce the group and play its clip. Show and, where appropriate, sound a brief listening cue. Wait as long as needed while the learner ties. Silence leaves the position unchanged. |
| F04 | Repeat | “Repeat,” “phir se,” or a supported equivalent replays the currently selected group. Repeating several times leaves the completion record unchanged. |
| F05 | Done | Advance completion only on an explicit, accepted command for the next unfinished group. Speak what was marked complete, then play the next call. Hold at group six on final completion. Distinct, deliberate confirmations can advance successive groups; duplicate recognition of one utterance counts once. |
| F06 | Go back and review | “Go back” or “pichhla group” plays the preceding group. At group one say “You're at the first group.” Review preserves all prior confirmations. Saying “done” while reviewing an already completed group returns to the first unfinished group and does not certify another one. |
| F07 | Where was I? | Report both saved facts aloud and wait. Handle first use (“No group marked complete yet”), a played but unconfirmed first group, an interrupted clip, and a finished lesson. This question changes neither position. |
| F08 | Undo | Undo the latest actual completion in the active attempt. Restore the prior confirmed group, move to the group whose confirmation was undone, replay it, and acknowledge the correction. If no completion exists, say so. Undo after the last group reopens the lesson. |
| F09 | Persistence | Save the lesson revision, last confirmed group, last clip that began playing, review position and completion status locally. Restore after refresh, tab close or app restart on the same browser and device. Save a single consistent record per logical change. |
| F10 | Language and replies | Offer Hindi or English spoken replies with matching on-screen text. Commands may include tested Hindi, English and mixed phrases such as “current group repeat karo.” The teacher's recording language is independent of the command language. Publish the exact tested vocabulary and language coverage. |
| F11 | Misheard speech | Recognise the whole utterance. “Abhi done nahi hua” must leave progress unchanged. If there is insufficient evidence of a command, ask again. For two plausible intents ask a specific choice. After two unclear attempts, expose large controls and leave the microphone available. |
| F12 | Feedback and correction | Announce accepted changes, show the recognised intent in plain words and make Undo reachable by voice and touch. Temporarily suspend recognition during app speech and clip playback. Resume only when the app is listening again. |
| F13 | Permission or sound failure | If the mic is denied or unavailable, explain how to enable it and provide manual controls for the current session. If playback fails, show the clip transcript when available and a Retry action. Never label a failed microphone demonstration as real voice input. |
| F14 | Safe reset and restart | Support “resume,” “restart this attempt” and “restore sample lesson” as distinct actions. Confirm destructive changes and tell the user which recordings or progress will be affected. Preserve the previous state if they cancel. |

## 4. State and data rules

The app should know what it played and what the learner reported. Only the learner or teacher can verify the yarn.

| Situation | Durable result |
|---|---|
| Brand-new attempt, before audio begins | No confirmed group, no last played group. |
| Group five begins after four was confirmed | Last confirmed = 4, last played = 5. Closing now must reproduce those facts. |
| The next clip cannot start after “done” | Persist the accepted completion. Keep the last played value on the last clip that actually started. Offer to retry the pending clip. |
| User reviews group three after confirming four | Last confirmed remains 4. Last played becomes 3. “Where was I?” accurately reports both; the next unfinished group is still 5. |
| Double callback, screen rotation or tab refresh | One utterance produces at most one completion. Re-rendering must not issue another command. |
| Corrupted record, missing clip or incompatible version | Preserve recoverable recordings, explain what happened, and offer a fresh attempt explicitly. Never invent a confirmation. |
| Storage is blocked or full | Warn that recovery after closing cannot be guaranteed. Let the user retry or continue in a clearly labelled session-only mode. |
| Same lesson open in two tabs | Only one tab should write the active attempt. Give the other tab a clear instruction to use the active session or reload. |

Store recordings and lesson versions locally, with stable lesson and group identifiers. Save a completed replacement recording before switching the lesson to it. Preserve the previous saved recording on failure. Group numbers are user-facing labels; the persistence layer must not bind an existing attempt to a different or freshly edited clip by accident.

## 5. Non-functional requirements

These are product design decisions and internal acceptance targets. Scaler's mandatory submission conditions appear in section 10.

| Area | Target and verification |
|---|---|
| Reviewer setup | A fresh public clone starts with `docker compose up`. Publish one documented application port, serve the main screen at its root, and include the sample lesson. Verify on a machine or clean environment without private credentials, local build caches or a .env file. Document any internet needed for the first build. |
| Real speech and responsiveness | Exercise the microphone in the browser the README identifies. Aim for a spoken acknowledgement within two seconds after the end of a short command on the test machine. Measure and report observed latency and the machine used. Long pauses while tying must never advance the lesson. |
| Reliability | Confirmations, playback and undo must survive refresh or close on the same browser profile. Verify at least ten interruption-and-resume cycles on the reference setup. A device change, cleared storage or private browsing can affect persistence; explain this before relying on local storage. |
| Noise and language | Test normal speech, background conversation, a negated command and an uncertain command. Count accidental advances separately from missed commands. Initially target zero accidental advances in the documented test set. List the actual speakers, languages, devices and sample size without generalising beyond them. |
| Accessibility | After starting practice, all routine actions should work hands-free. Also support keyboard and touch, readable large controls, visible focus, high contrast and text equivalents for app replies. Distinguish listening, playing, waiting and error states with words as well as colour. |
| Privacy | Request microphone access only when recording a lesson or practising. Make listening obvious and provide a stop control. Save only intentional lesson recordings and progress. Keep ordinary command audio transient. Disclose any selected provider that receives audio and obtain permission for recordings used in a public demo. |
| Cost and availability | Plan for local audio playback, local progress and key-free command recognition. Include chosen models and licence notices or document deterministic downloads. An optional provider outage must not prevent startup. Clearly identify any voice feature that needs connectivity. |
| Compatibility | Record the OS and browser versions actually tested. Test desktop localhost. Test microphone permission on HTTPS before publishing a mobile-accessible live link. Provide actionable recovery text when recording, storage or playback is unavailable. |
| Maintainability | Separate the command interpreter, progress transitions, audio capture/playback and storage so each can be checked independently. Keep the acceptance scenario and expected outcomes reproducible from the public README. |

## 6. Implementation and dependencies

A practical solo implementation is a browser interface served on the mapped Docker port, a small local speech service, and browser storage for recordings and progress. Use a short list of commands with explicit intent handling. An LLM is unnecessary for deciding whether a knot group was confirmed. A learner can use a Kashmiri lesson without automatic transcription because the master records the call directly. Spoken command recognition and spoken lesson playback are different capabilities.

| Dependency | Proposed use | Risk and fallback |
|---|---|---|
| Browser microphone and audio | Capture an intentional utterance and play the teacher's recorded clip. | Permission denial, audio feedback and insecure mobile origins. Show the failure, offer a retry and manual controls, and test real speech on localhost or HTTPS. |
| Local speech recognition | Evaluate a small Vosk Hindi or Indian English model and package the tested choice with the service. Test mixed phrases explicitly before advertising them. | Model quality varies by speaker, vocabulary and noise. Reject uncertain commands, keep the place and ask for clarification. Measure download size, first-start time and runtime on the reviewer setup. |
| Spoken app replies | Use packaged recordings for essential prompts and group numbers, or verify a suitable installed voice. Keep a text equivalent. | Device voices vary. Bundle the critical “Where was I?” response components so the main demonstration works predictably. |
| Browser storage | Save lesson audio, revision and attempt state on the device. | Storage may be full, cleared or temporary. Handle save failure visibly and avoid confirming that progress was saved until the write succeeds. |
| Container registry and hosting | Pin build dependencies, document the initial download and serve a single public entry point. Optional live hosting serves the same version as GitHub. | A slow first pull or sleeping host can spoil evaluation. Record the first clean start and test public access after an idle period. Keep the Docker route usable independently. |

Use the published model licences and keep the actual provider, model version, key requirement, expected cost and fallback in both README and deck. [Vosk model catalogue](https://alphacephei.com/vosk/models) · [Browser microphone requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

## 7. Acceptance tests and evidence

For every run, record the build or commit, device/browser, input spoken, expected result, observed result and pass/fail. Use a real microphone for voice claims. Scripted inputs can test the state machine separately.

| Test | Procedure | Pass condition |
|---|---|---|
| T01 · First use | Clone into a new directory, omit .env and secrets, run Docker Compose, open the published port. | Main screen, sample and practice entry appear. Actual microphone input can drive the documented core flow. |
| T02 · Interruption | Confirm four, start five, close, reopen, ask “Where was I?”, then “repeat.” | Correct two-part spoken reply. Five replays and four remains the last confirmed group. |
| T03 · Physical check | Tie part of a sample group and interrupt before confirmation. Inspect the yarn after the spoken readback. | The learner can decide which knots remain. The app makes no assertion about a partial group it cannot observe. |
| T04 · Correction | Repeat twice, review an earlier group, confirm an unfinished group, then undo it. | Repeats and review preserve completed work. Undo reverses the last real advance exactly once. |
| T05 · Noise and negation | Try silence, cross-talk, a supported mixed phrase and “abhi done nahi hua.” Play a recorded clip containing a command word. | Silence, rejected speech and app playback cannot advance the lesson. Valid commands produce the advertised response. |
| T06 · Boundary cases | Go back at one; finish six; ask for status; undo final completion. | No group zero or seven. Completion and reopened practice are clearly announced. |
| T07 · Recording | Replace one clip, cancel a second replacement, reload the page and review the saved lesson. | The intended clip persists, the cancelled edit changes nothing, and an existing attempt stays tied to its revision. |
| T08 · Permissions and failure | Deny microphone permission, retry, and exercise blocked storage or missing audio. | Accurate explanation, useful fallback and no false acknowledgement of playback or a durable save. |
| T09 · External review | Open the public repo, video, final PDF and optional deployment in a signed-out browser. | Correct public assets, readable text and a working path from repo to app. |

**Impact evidence.** Compare two short patterns of similar difficulty. Use an ordinary audio recording for one and Talim Saathi for the other. Interrupt each attempt after a call begins and before the learner finishes its group. Record correct restart, time to resume, skipped/repeated knots and requests for help. Counterbalance the order across participants when practical. A solo self-test is valid engineering evidence; label it as such. The previously proposed trial with 12 apprentices and two masters, and its target of at least 10 correct restarts, remain prospective until actually conducted.

## 8. Complete product direction

The Round 2 build should deliver a coherent teaching and practice product from recording through recovery. These additional capabilities describe the fuller product the team could develop at the finale or afterwards. Promote one into the submission only after it passes a documented end-to-end test.

| Capability | Full-product behavior | Evidence before claiming it |
|---|---|---|
| Lesson library | Teachers name and organise multiple motifs with their language, group count, audio, transcript where available, and revision history. | Two saved lessons can be edited and resumed independently. |
| Shared devices and learners | A teacher can switch between local learner profiles and explicitly choose the learner before resuming. | Two learners practising the same motif retain independent progress. |
| Teaching-language packs | Teachers can configure supported local command phrases, hear them back and practise them before a lesson. | Report performance with consenting speakers, including accents, background speech and negated commands. |
| Teacher review | A learner may share a simple practice summary with a teacher. A teacher can record whether the physical sample matches the motif. | The screen clearly distinguishes learner-confirmed progress from teacher-observed work. |
| Backup and transfer | Explicitly export and restore a permissioned lesson package and, separately, a learner's saved attempt. | A round-trip import preserves audio, group order and revision without overwriting another learner's work. |
| Offline deployment | After installation, make the complete tested flow available in a workshop with intermittent connectivity. | A documented network-disconnected test covers a real spoken command, replay and recovery. |

## 9. Solo delivery plan

| When | Shubham's task | Exit test |
|---|---|---|
| 27 Nov | Build the sample lesson, microphone input, command interpretation, durable state, and spoken recovery in one runnable flow. | Close after hearing five and confirming four. Recover by voice on reopening. |
| 28 Nov | Complete teacher recording, corrections and failure handling. Package with Docker. Try the clean start and physical interruption tests. | Record actual outcomes, including any failures, and the supported browser and language. |
| 29 Nov | Freeze a working build, film the demo, write the text-based deck, and test all public artifacts while signed out. | A fresh reviewer can start the app and understand the product from the video and deck. |
| 30 Nov | Recheck the published versions, enter the submission, and allow time to correct an initial verification failure before 11:59 pm. | Dashboard shows the verified submission. Save its confirmation. |

Shubham owns all tasks. Another person's clean install is a useful optional check. When working alone, use a fresh clone, a clean environment and a separate browser profile. Prioritise fixes to startup, actual microphone input, saved progress and spoken recovery before expanding the lesson library or adding a deployment.

## 10. Official submission checklist

### Public GitHub repository

- [x] Verified public access to the repository and the published handoff through the GitHub API without credentials.
- [x] The tracked server implementation alone contains over 2,200 nonblank, non-comment lines of Python, excluding generated assets, tests and libraries. The 27–30 November commit history records the development window. The team lead confirms authorship on submission.
- [x] The root Compose file maps host port 3000 to the learner app. [Startup and response checks](https://github.com/Immortal-CyberGuy/talim_sathi/actions/runs/46262854367) passed.
- [x] The clean Ubuntu workflow started the app with no .env file and no secrets. It verified the studio, bundled speech-model readiness and keyless transcript import. Google-backed practice and live vision require an optional server credential.
- [x] The public checkout includes a blank-key .env.example. A pre-publication scan covered tracked history and configured credential values.
- [x] The [README](README.md) and [two-minute reviewer guide](docs/reviewer.md) cover prerequisites, startup, port, permissions, supported languages, downloads, cloud dependencies and the group-four/group-five checkpoint.

### YouTube demonstration

- [ ] Upload the working demo to YouTube as public or unlisted. The official maximum is three minutes; the team's target is about two minutes.
- [ ] Play it signed out, confirm its duration and audio clarity, and paste the YouTube URL into the form. Vimeo and Drive links are rejected.
- [ ] Show real microphone input, the app's spoken answer, and the physical interruption-and-recovery scene. Mark illustrative sample material and identify who tested the prototype.

### Pitch deck

- [x] The Round 2 PDF has 10 pages and is under 10 MB. Text extraction was verified on every slide.
- [x] The deck covers the problem and solution, intended users and sourced audience context, dependencies and cost or outage fallbacks, plus a launch plan with explicit pilot targets.
- [ ] Open the final PDF and upload that exact file to the form.

### Optional live link and submission form

- [ ] If providing a live URL, open it signed out, grant microphone access and reproduce the same core flow as the repository. A working deployment earns a small bonus; omission carries no penalty.
- [ ] Select “An extension of my Round 1 idea,” enter Kram Studio, choose Livelihoods and small business and select the actual state where the team is based.
- [ ] Confirm all three required items are present, read the build instructions to the end and complete the dashboard attestations.
- [ ] Submit once the items are ready. Drafts remain editable before verification. The dashboard says initial link/deck checks take about a minute; a failed check may return the submission to draft and trigger an email. Correct and resubmit before the deadline if that happens. Once verified, the submission is locked. An existing unsubmitted draft is automatically submitted at the deadline.
- [ ] Keep required materials public or accessible through the 2 Dec results. Keep the public repository through the conclusion of Round 3 if shortlisted. Keep optional hosting reachable during evaluation. A successful initial check does not prove a later Docker run will work.

## 11. Demo storyboard and deck outline

| Demo clock | What the viewer sees and hears |
|---|---|
| 0:00–0:15 | Show the practice sample and identify the learner. Explain the difference between hearing a call and finishing the knots. |
| 0:15–0:35 | Show the master's saved clip, select the sample and give a real spoken command. |
| 0:35–1:15 | Confirm group four, hear five, tie part of the group, close and reopen. Ask “Where was I?” Capture the answer and the actual sample in the same sequence. |
| 1:15–1:40 | Ask for repeat, inspect the sample, finish the group and confirm. Show how an accidental confirmation can be undone. |
| 1:40–2:00 | Show a genuine test result or an explicitly identified limitation, and show the repository startup command. |

Suggested PDF structure: (1) learner and setting; (2) current workflow and the interruption; (3) product and spoken recovery; (4) first users, addressable audience, assumptions and source; (5) what was tested and what remains a hypothesis; (6) voice, storage and hosting dependencies with failure modes and costs; (7) launch plan, beginning with one master and one practice motif and expanding after observed repeat use. Approach training groups as prospective contacts. Report partnerships only if established.

For market context, the Indian Institute of Carpet Technology reports 1,200 people trained in its elementary woollen carpet-weaving programme across several districts. This is historical training reach. Use a separately labelled bottom-up estimate for potential adoption, based on reachable teachers, learners per teacher and likely reuse. [IICT training figures](https://iictsrinagarcarpet-gi.org/activities)

## 12. Final sign-off record

Fill these fields from the final submission and keep the evidence until the evaluation ends.

| Item | Enter before sign-off |
|---|---|
| Public GitHub repository and tested commit | [Public source](https://github.com/Immortal-CyberGuy/talim_sathi) · [Latest reviewer startup runs on main](https://github.com/Immortal-CyberGuy/talim_sathi/actions/workflows/verify.yml?query=branch%3Amain). Each run identifies the source commit it tested. |
| Clean-clone date, operating system, browser, command and mapped URL | 30 Nov 2026. Clean GitHub-hosted Ubuntu runner used docker compose up --build --detach --wait without a .env file or secret. Host port 3000 maps to 8000. The run checks the Kram Studio page, models, bundled media, keyless import and the API test suite. [Startup evidence](https://github.com/Immortal-CyberGuy/talim_sathi/actions/runs/46375593798) |
| Actual microphone languages tested and observed results | Synthesized EN and HI fixtures; English recovery commands passed. Hindi decoding was inconsistent. Native Chromium file-backed mic passed. A human speaker in the workshop remains untested. See server/SPEECH_TESTS.md. |
| Confirmed recovery and correction test results | 10/10 tab-reopen checks, true decoder recovery 4/5 and repeat with 0 page errors. See evidence/voice-recovery.json and tests/BROWSER-RESULTS.md. |
| YouTube URL, visibility and exact duration | [Kram Studio demo MP4](release/Kram-Studio-Demo.mp4), 2:14, H.264 with English narration and open captions. YouTube upload and signed-out link check pending. |
| PDF filename, number of pages, size and text extraction check | [Kram-Studio-Pitch.pdf](release/Kram-Studio-Pitch.pdf), 10 pages, 468,724 bytes. All ten pages contain selectable text. [Editable PowerPoint](release/Kram-Studio-Pitch.pptx). Portal upload pending. |
| Optional live URL and last successful check | [Public Kram Studio on Vercel](https://kram-studio.vercel.app/), checked anonymously on 30 Nov 2026. Text practice and English transcript import run without credentials. Recorded lessons transfer between devices as files on this host. The Docker build includes durable learner links. |
| Team-base state, submission time and dashboard verification | Lead enters their actual team-base state, the YouTube URL and the PDF before the one-time dashboard submission. Portal submission pending. |
| First-user pilot, measured impact and adoption | Proposed; record evidence only after testing |

[Participant dashboard](https://hackos.scaler.com/wispr/dashboard.html) · [Hackathon scope and current status](./01%20-%20Hackathon%20Scope%20and%20Current%20Status.md)
