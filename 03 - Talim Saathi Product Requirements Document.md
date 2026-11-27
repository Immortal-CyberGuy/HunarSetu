# Talim Saathi — Product Requirements Document

| Document control | Value |
|---|---|
| Version and date | 1.0 · 27 November 2026 · Round 2 planning baseline |
| Product owner, engineering, QA and release | Shubham Garg, solo builder for Team CodeBlooded |
| Decision | Extend the Round 1 idea under Inclusive education. Deliver a working voice-first prototype by 30 November. |
| Parent | [Project tracker and submission checklist](./02%20-%20Product%20Specification%20and%20Submission%20Checklist.md). Update live task status, blockers, evidence and submission links there. |
| Context | [Hackathon scope and current status](./01%20-%20Hackathon%20Scope%20and%20Current%20Status.md). The signed-in dashboard governs submission details. |
| Document boundary | This PRD defines intended behavior and acceptance criteria. Package versions, test results, user feedback and release URLs become evidence when recorded against a tested commit. |

## 1. Product decision and measures of success

**Problem.** During individual practice, a Srinagar carpet-weaving apprentice can hear a colour and knot count, start tying, and be interrupted. Scrubbing through audio reveals what the master said. It cannot tell the apprentice which group they last said they finished. That missing fact is the reason to build this product.

**Product promise.** A teacher records a six-group practice pattern. The apprentice listens, repeats, confirms and recovers their place by speaking. On return, the app says, for example, “You marked group four complete. Group five was the last call I played.” The learner inspects their yarn to decide how many knots remain. Teacher demonstration and inspection of the physical work remain part of learning.

| User | Situation and job | Observable success |
|---|---|---|
| Apprentice | Hands occupied and eyes on a practice piece, sometimes with conversation nearby. | Resume the right part of the pattern after a break without a teacher reminding them which call was confirmed. |
| Master weaver | Wants to reuse familiar words, rhythm and pronunciation. | Record, audition and publish six calls without transcription. A prior practice attempt still uses its original audio. |
| Hackathon reviewer | Starts from a public repository and supplies no keys. | Run one Compose command, open the sample, give a real spoken command and reproduce the interruption. |

| Measure | Internal target or method |
|---|---|
| Durable recovery | Ten out of ten scripted close/reopen cycles with both saved facts correct in the supported setup. |
| False advances | Zero in the recorded release test set covering silence, own playback, known negatives, ambiguity and background conversations. Report the denominator and all exceptions. |
| Response time | Aim for an audible acknowledgement within two seconds after the end of a valid utterance. Report median and slowest observed response, device, model and test count. |
| Physical usefulness | Observe correct restarts, time to resume, assistance, skipped knots and repeated knots versus ordinary audio. The proposed 12 apprentices and two masters, and target of at least 10 correct restarts without prompting, are a future pilot. |
| Teacher effort | Measure minutes to prepare six clips and minutes spent repeating calls in comparison sessions. Estimate the number of reuses needed to recover preparation time when there is measured time saved. |

**Release boundary.** Round 2 delivers recording, practice, spoken controls, recovery, corrections, accessibility fallbacks, local persistence, runnable deployment and submission artifacts. A larger library, multi-learner profiles and teacher reporting are specified in §10. Do not advertise an untested language, on-device inference on a hosted deployment, knot detection, or a verified artisan partnership.

## 2. Screens and interaction design

Use one column on phones, labelled controls with generous touch targets, visible keyboard focus, and text for every app status. Offer Hindi and English interface replies. A lesson may be in Kashmiri regardless of the command recognizer. Expose the command language and accepted phrases before the first session.

| Surface | Entry and primary controls | States and exit condition |
|---|---|---|
| S1 Home | Show active lesson title, six groups, sample/teacher label, reply and command settings, Practise/Resume and Prepare lesson. | On first use show the sample. On return show saved progress without playing anything. A missing lesson offers sample recovery. |
| S2 Prepare lesson | List six ordered groups. Each has source, preview, optional transcript and Record/Replace. Display which edits are pending. | Saving publishes a whole revision. Cancel leaves the prior revision active. Leaving with edits prompts to save or discard. |
| S3 Record a call | Open from one group. Record, show recording state and duration, Stop, Preview, Retake, Use clip or Cancel. | Empty recording, denied mic and failed storage each give a specific recovery. Stop releases mic tracks. Replaced sample transcripts must be cleared or updated alongside the new audio. |
| S4 Practice | Start/Resume grants audio access. Display selected group, **Last group you marked complete**, **Last call played**, mic state, Stop listening and large manual controls. | Announce → play → listen → wait. Pause during app output. Allow indefinite quiet while tying. A command and a button invoke the same state transition. |
| S5 Recovery/completion | Recovery is a state of Practice, reached after a saved attempt or by spoken status. Completion follows confirmation of the last group. | Read status then wait. After completion offer Review, Undo and Start fresh. Reset asks for explicit confirmation. Browser back or refresh must not reset progress. |
| S6 Help and recovery dialogs | Reachable from Home or Practice. Show examples in the chosen language, mic access, audio input status, retry and alternatives. | Handle denied mic, disconnected recognizer, ambiguous command, saving failure, tab conflict and reset. Dismiss returns to the same group. Touch fallback remains available. |

**Accessibility acceptance.** Complete Home → start → recovery with a keyboard. After a deliberate start gesture, complete repeat, confirm, status and undo hands-free. Test zoom at 200%, visible focus and no clipped primary controls on a narrow phone viewport. Use a polite live region for status. Avoid screens that speak the same message twice when an assistive reader is active.

## 3. End-to-end workflows

1. **First practice.** Open the sample → select command and reply language → tap Start → grant mic access → hear the first group → wait. If permission is denied, show retry and manual practice. Starting, silence and permission changes never certify work.
2. **Teacher authors a lesson.** Open Prepare → choose group → record a call → preview → use clip → repeat for other groups → review the six calls → save revision. A master may replace a single call and retain the other five. An unsaved or failed edit preserves the previously published version.
3. **Normal work.** The learner ties a group, says “done,” hears the confirmation and then the next call. “Repeat” replays the current call. “Go back” plays the previous call for review. No automatic timer advances a learner.
4. **Interrupted group.** Confirm four → play five → tie two of four illustrative blue knots → close. Reopen → Resume → ask “Where was I?” → check yarn → repeat five → finish physically → confirm. Never suggest the app saw the first two knots.
5. **Correction.** A mistaken confirmation is announced. “Undo” reverses the last actual completion, reopens that group and replays it. Repeated delivery of the same recognizer event has no additional effect.
6. **Noisy room or ambiguous input.** Ignore silence and audio from the app. On an uncertain utterance ask for clarification, using concrete choices when available. After two unclear attempts show labelled buttons. A rejected command or a cancelled clarification leaves progress unchanged.
7. **Finish and reuse.** Confirm group six → read completion → allow review and undo. Start fresh clears the attempt after confirmation. Restoring the sample switches the lesson only after explaining the effect on an active attempt.
8. **Shared device or failure.** A second tab opens the attempt read-only while the first writes. Closing or losing the active tab allows a deliberate takeover after checking the saved version. If storage becomes unavailable, explain that recovery is unavailable until saving succeeds and offer explicit session-only practice.

## 4. State, data and voice contract

| Action | Required state transition and feedback |
|---|---|
| First start / resume | First start begins group one. Resume restores the saved attempt and listens for a command after the user gesture. A remaining scheduled clip does not silently overwrite the recovery position. |
| Done / “ho gaya” | Only advance the next unfinished group after its lesson clip has started and an explicit positive intent is accepted. Persist the new confirmed count before acknowledging success. Mark the next call pending until audio actually starts. Six is terminal. |
| Repeat / “phir se” | Replay selected group. Record the last call played when the lesson audio starts. Do not change the confirmed count. |
| Go back / “pichhla group” | Review one earlier group, stopping at one with an explanation. Saying “done” during review returns to the first unfinished group without marking another group complete. |
| Where was I? | Speak last confirmed and last played. Optional next unfinished hint is explicitly labelled. Status speech is separate from lesson playback and cannot change the saved playback position. |
| Undo / chosen Hindi equivalent | Reverse one actual completion and replay that group. If nothing can be undone, say so. Repeated distinct undo commands can walk back existing confirmations in order. |
| Negation, partials and duplicates | Handle whole utterances. “Abhi done nahi hua” does not advance. Partial transcripts never write state. Deduplicate final events by session and utterance ID. Discard stale responses arriving after stop or reconnect. |
| Broken playback or save | A failed next clip leaves the previous last-played value intact and the next group pending. A failed durable write cannot elicit “saved.” Offer Retry; explicit session-only mode must remain distinguishable. |

**Stored records.** Lesson revision contains a stable lesson/revision ID, title, language, ordered group IDs, clip references, source labels, and optional group transcripts. Locally recorded audio is stored as a Blob with its detected media type. An attempt contains an ID, lesson revision, confirmed count (0–6), selected group, last actually played group or null, pending group or null, completion status and monotonically increasing record version. Keep sufficient event identity for duplicate suppression. Preferences store command and reply language. Recognition transcripts and ordinary mic audio are transient by default.

**Write rules.** Use a single IndexedDB transaction for each logical edit; commit a new clip, revision and current-revision pointer consistently. Keep old revisions referenced by attempts. Use a single writer per attempt with version checks inside transactions. On a conflicting write, reload the winning state before accepting a fresh command. Dispatch external effects such as playback after the durable state transition, and mark playback only on a real start event. A crash between those events must preserve the true last confirmed and last played facts.

## 5. Architecture and dependency register

**Implementation decision.** Use a single-origin web app. HTML, CSS and browser JavaScript render the lesson screens. A React dialog built with shadcn/ui, Radix and Motion provides the bilingual command reference. The home screen offers an on-demand Three.js rug view and a bundled still preview. A Python service serves the UI and transcribes short microphone utterances. The browser interprets commands and saves learner progress locally. Explicitly shared lesson revisions are stored on the application host. Both a touch action and a spoken command use the same state transition. No account or paid API is required for the release path.

| Component | Choice and responsibility | Provisioning, risk and fallback |
|---|---|---|
| Container and entry point | Docker Engine + Compose v2. One app service. Publish host 3000 to container 8000 and bind the service to 0.0.0.0. | Pin the release base image, copy sample assets into it and document initial network downloads. Test an empty-cache build with no .env file. |
| Application service | Python 3.11 Debian slim, FastAPI, Uvicorn with WebSocket support. Deliver static UI, health status and streaming speech from the same origin. | Verify OS/CPU wheel compatibility in Phase 1. Record exact versions in a release lockfile after a successful clean build. An unavailable recognizer must leave the home screen and recovery instructions accessible. |
| Command recognition | Vosk with candidate models vosk-model-small-hi-0.22 and vosk-model-small-en-in-0.4. Choose the command language when starting a session. | Download and checksum pinned archives during image build. Record size, licence, startup time and tested hardware. Test mixed phrases explicitly. Publish only language configurations that pass real microphone tests. [Vosk model catalogue](https://alphacephei.com/vosk/models) |
| Microphone transport | getUserMedia and AudioWorklet capture and convert device-rate audio to 16 kHz mono signed 16-bit PCM. A same-origin WebSocket carries short-lived audio frames. | Test a real 44.1/48 kHz input, permission denial, reconnect and HTTPS on mobile. Pause capture and discard queued frames during app playback. [Microphone requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) |
| Teacher audio and spoken replies | MediaRecorder for teacher clips, HTML audio for playback. Bundle bilingual acknowledgements, group numbers and recovery prompts. | Detect supported MIME types. Preview before saving. Teacher audio remains in the teacher's own language. Keep a matching text equivalent. [MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder) |
| Durable local data | IndexedDB transactions for recordings, lesson revisions, preferences and attempts. | Test write failure, upgrade and two open tabs. Browser origin/profile determines access to local recordings. [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) |
| Test and distribution | Node's built-in test runner for the browser-independent state reducer, Python tests for the recognizer protocol, Playwright for browser flows. GitHub, YouTube and a searchable PDF exporter supply release artifacts. | Development tools stay outside the runtime image where possible. Automated audio fixtures supplement an actual speaker and microphone. Record tested versions and licences. [Playwright](https://playwright.dev/python/docs/intro) |
| Optional public hosting | A host capable of running the same container behind HTTPS and forwarding WebSockets. | Measure memory, cold start, current hosting cost and idle behavior before publishing. Hosted command audio travels to the service; explain this and discard it after recognition. Local Docker remains the required deployment. |

**Service contract.** GET / serves Home, GET /healthz reports process liveness, GET /readyz reports model readiness, and /ws/commands negotiates version, session, language and sample format. The server emits partial, final or error results keyed by session and utterance ID. Only a final result for the current listening session can initiate a command. On disconnect, abandon partial data, show the interruption, restore the saved position and explicitly resume recognition. Cap audio buffers per connection, release idle sessions and retain no command audio by default. [FastAPI WebSockets](https://fastapi.tiangolo.com/advanced/websockets/)

**Source layout.** Root contains README, Dockerfile, docker-compose.yml, dependency locks, model checksums, credits and .env.example if variables are used. Organize UI, audio, intent handling and storage under web/, speech service under server/, original sample media under assets/, and deterministic, browser and manual tests under tests/. List direct versions and resolved transitive dependencies at release. These are planned implementation choices.

## 6. Quality requirements and acceptance suite

Engineering tests use a fixed lesson revision. Capture build commit, machine, OS, browser, selected model, expected result, observed result and evidence. Test real microphone input, then isolate state transitions with reproducible inputs. Capture missed commands separately from unintended confirmations.

| Case | Release test | Evidence required |
|---|---|---|
| AC1 · Clean startup | Public clone, no keys, no .env, one Compose command, mapped port opens Home. Speak a command. | Command, URL, first-start time, actual device and result. |
| AC2 · Recovery | Confirm four, hear five, close, reopen, ask status and repeat. Perform ten cycles. | Counts of correct saved positions and actual spoken reply. |
| AC3 · Fault between confirmation and playback | Fail group-five playback immediately after confirming four. Retry without issuing another completion. | Correct completion remains; last-played advances only when five actually starts. |
| AC4 · Voice integrity | Try positives, negation, silence, ambiguous speech, duplicate/stale callbacks, incidental voices and the app hearing itself. | Phrase list, attempts per configuration, false advances, rejected valid inputs and any limitations. |
| AC5 · Boundaries | Repeat twice, review earlier work, return to next unfinished group, undo at zero, finish six, undo final confirmation. | No unexpected completion or out-of-range group; appropriate audible and visible feedback. |
| AC6 · Authoring | Save one replacement, cancel another, reload and resume an attempt pinned to the previous revision. | Older attempt retains its clips; a new attempt plays the published revision. |
| AC7 · Degraded operation | Deny mic, stop audio device, block storage, disconnect service and open a second tab. | Clear recovery action; no false save or playback claim; another tab cannot clobber progress. |
| AC8 · Accessible operation | Test keyboard navigation, 200% zoom, visible focus, narrow mobile viewport and supported screen-reader labels. Complete the core flow hands-free after Start. | Record browser and pass/fail per path. |
| AC9 · Packaging | Open public code, video, PDF and optional live deployment signed out, against the recorded release commit. | Link checks, precise video length, PDF size/pages and text-selection test. |

**Privacy and performance.** Ask for microphone permission at a deliberate action, clearly indicate listening and release device tracks on exit. Store teacher clips only after an explicit save. A Stop action ends streaming. Keep routine speech transient and omit its contents from server logs. Measure end-of-speech to first audible acknowledgement, cold model load and warm startup. Distinguish measured results from targets. Test runtime with external internet disabled after the image has been built before claiming offline use.

## 7. Deployment and release operations

1. Build on the declared platform, pin compatible dependencies and model licences/checksums. Verify a fresh install and avoid private registry credentials. Decide the supported browser and command vocabulary from observed tests.
2. Package original sample clips, spoken reply assets, static frontend and speech service. Document startup at the repository root with `docker compose up`, mapped port, shutdown with `docker compose down`, and recovery when the port is already in use.
3. Run a clean-clone build and a restart separately. Verify browser mic permission, model readiness and saved progress across restart using a consistent browser origin. Container restarts should not clear browser-held lessons.
4. Record the tested commit/tag. Optional HTTPS hosting uses this same revision; verify a real microphone, WebSocket upgrades, cold-start recovery and zero credential prompts on a phone. If it fails, omit the optional URL from submission.
5. Before submission, rollback to the previous working revision or fix forward and rerun smoke tests. Preserve compatible saved state; disclose migration or deliberate reset when necessary. Re-record the demo if a visible behavior changes. Keep the verified version available through evaluation.
6. Check the actual public repo, YouTube video and exported PDF after release. The parent holds the final URLs, exact file properties, date of verification and outcome.

## 8. Dependency-ordered implementation backlog

Shubham owns every task. Stable work IDs below correspond to the parent tracker. Dependencies refer to work IDs. Timing is a solo planning target. Advance a phase when its evidence gate passes.

| Work ID / phase | Depends on | Action and definition of done |
|---|---|---|
| W01 · P0 Definition | Start | Freeze the six-group example, status wording and physical restart scene. Obtain original or permitted audio or label an illustrative sample. Create the source repo and define the browser test setup. |
| W02 · P1 Runnable shell | W01 | Build Home, serve sample assets and expose the real app port from Compose. Prove first load without keys or .env. |
| W03 · P1 Speech feasibility | W02 | Capture real mic audio, transcribe one command on the target machine, and demonstrate refusal of a negated “done.” Record model, memory, latency and failure cases before committing to language coverage. |
| W04 · P2 Progress model | W01 | Implement lesson/attempt schema, pure command transitions and store transactions. Unit-test review, undo, boundaries, duplicates and the split between confirmed and played. |
| W05 · P2 Playback and recovery | W02, W04 | Implement audio sequencing, playback-start event, saved resume, truthful spoken status and handling of a pending failed clip. Prove four-confirmed/five-played across reopen. |
| W06 · P2 Voice integration | W03, W05 | Route speech and touch through the same controller. Implement suspend/listen, ambiguity, negation, deduplication, stale sessions and confirmation feedback. Run AC2–AC5 with real audio. |
| W07 · P3 Teacher workflow | W02, W04 | Implement six-group editor, record/preview/retake/cancel, version publishing and revision retention. Test AC6 including an unsuccessful save. |
| W08 · P3 Language and accessibility | W06 | Finish English/Hindi prompts, documented aliases, control labels, focus order, narrow layout and mic/help dialogs. Test only the declared supported combinations. |
| W09 · P3 Error recovery | W05, W06, W07 | Enforce single writer, IDB failure behavior, permissions, missing clips, reset confirmation and safe reconnect. Reproduce AC7 without losing an intact lesson. |
| W10 · P4 Build verification | W06, W07, W08, W09 | Pin dependencies, complete the README and licence inventory. Run all acceptance tests on a fresh clone. Record actual speaker and physical-sample tests, plus known limitations. |
| W11 · P4 Impact and release narrative | W01, W06 | Compare audio vs app on a physical pattern; label self-tests. Draft user reach, launch plan and dependency-cost narrative. Keep untested pilot estimates explicitly prospective. |
| W12 · P5 Public release candidate | W10 | Publish the tested public commit. Verify Compose startup signed out. If hosting is chosen, verify the matching revision over HTTPS. Record the URLs and commit. |
| W13 · P5 Film and deck | W11, W12 | Film a real spoken recovery, publish the video, export a searchable PDF and verify both assets. Complete the form data, including Shubham's actual base state. |
| W14 · P6 Submission | W12, W13 | Complete the parent checklist, verify links signed out, submit with time to spare and record the verification result. Maintain access through evaluation. |

**Solo critical path.** Begin W01 → W02 → W03; W04 can be completed before integrating recognition. Bring W05 and W06 together early enough to test the single most important scene. A working speech spike alone does not satisfy the gate if progress fails after a restart. Sequence teacher authoring, error handling and accessibility before freezing the public candidate. Suggested dates are P0–P2 on 27–28 Nov, P3–P4 on 28–29 Nov, P5 on 29–30 Nov and P6 on 30 Nov. The submission deadline takes precedence over optional hosting.

## 9. Risks, launch and official submission

| Risk | Decision and exit evidence |
|---|---|
| A voice or noise falsely confirms work | Reject uncertain/negated results, announce each accepted confirmation and support undo. Test short commands with background speech and show the actual failure count. |
| Playback is mistaken for physical completion | Keep two records and use precise spoken wording. Show an interrupted partial group and physical inspection of the yarn in the demo. |
| Offline model or mixed-language performance is insufficient | Prioritize the best tested configuration; explicitly label unavailable modes. Keep key-free startup and real voice in the supported setup. |
| One-person schedule slips | Preserve the complete learner/teacher flow, tests and required artifacts. Put time-consuming, optional hosting and later product expansion after them. |
| Educational usefulness remains uncertain | Approach one master and apprentice with a six-group motif, observe recovery versus a normal recording, then approach training groups for additional sessions. Describe prospective contacts and target reach accurately. |

**Submission contract.** Choose Round 1 extension and Inclusive education. Public original GitHub source written during the hackathon, roughly 300+ original lines, docker-compose.yml and published app port; main screen starts with no keys or .env and environment variables, if used, are described in .env.example. YouTube must be public/unlisted and at most three minutes (team target about two minutes). The uploaded PDF must contain readable text, at most 30 pages and 10 MB. Cover problem/solution, users/addressable market, dependencies/costs/outages, and acquisition/growth. Optional public HTTPS link can earn a bonus. Submit by 30 November at 11:59 pm as displayed. Failed initial verification may reopen a draft before the deadline; a verified submission is final. Keep required materials accessible for 2 December results and the repo public through the finale if shortlisted. Use the parent to record actual evidence and final sign-off.

## Master recordings and learner access

The master records an audio call for each group. Each group can also have one optional camera demonstration or a selected MP4/WebM clip up to 8 MiB. The master previews the recording, accepts the take and publishes the lesson revision locally. Creating a learner link is a separate deliberate action that uploads the saved calls and demonstrations to this app host. A package file also supports handoff between devices.

A learner opens the link and explicitly saves the shared revision to their library. Opening it again uses the existing local copy with the current learner's progress. Another learner can practise the same material independently. During a demonstration the speech recognizer pauses. Closing or finishing the video leaves the selected group, last call played and confirmed group intact. Later edits can be issued under a new link. Links grant access to anyone who has them and contain lesson media only.

**Acceptance.** Use separate browser profiles. Capture an audio call and a demonstration, publish the revision, obtain a link, and play both on the learner profile. Watch the video, confirm the group, and reopen the link. The lesson should appear once and the last confirmation should survive.

## 10. Full-product phases after the Round 2 delivery

| Phase | Depends on | Work, screens and acceptance |
|---|---|---|
| P7 · Pilot and lesson library | Stable P4 product, participating teacher | Add a library screen, motif title/language/search, variable group counts and revision history. Pilot individual practice with consent. Two lessons must resume independently. |
| P8 · Shared learning and teacher review | P7 revision IDs and pilot evidence | Add a local profile chooser, lesson assignment and teacher review screen. Track apprentice-reported completion separately from teacher-observed physical work. Switching learners must preserve both attempts. |
| P9 · Transfer and language packs | P7 package format, P8 ownership, tested vocabulary | Add explicit export/import, version conflict handling and a language-pack setup/test screen. Require informed sharing, a lossless round-trip and tests with speakers of each advertised language. |
| P10 · Workshop rollout | P7–P9 usability and operations evidence | Test offline installation, update/rollback compatibility and support in the workshop environment. Compare correct restarts, teacher preparation and repeat usage before scaling to more groups. |

**Review and change control.** Update product behavior, scope or assumptions here and record the decision in the parent. Update task status, links, blockers, test outcomes and submission state only in the parent tracker. A feature is ready to claim when its acceptance test passes on the release candidate.
