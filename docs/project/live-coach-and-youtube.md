# HunarSetu · Live visual coaching and YouTube lessons

## Home for shop owners and new teammates

Home opens with a shop owner recording a repeatable task. The page links to lesson recording, the workshop for sharing, and the learner’s library. An illustrated packing-counter conversation shows a worker asking where they left off after serving a customer. The example is labeled separately from the three playable starters. A shop with an existing training video can open the YouTube importer directly.

The new introduction, conversation and actions are available in all eleven interface languages. The production build and 66 JavaScript tests pass. Chrome checks covered desktop and mobile Home, entering the practice modes, keyboard navigation and 11 automated accessibility scans.

## Library and dedicated coaching modes

Approved direction: use a permanent light theme. Home offers the library and tutorial import. Lessons and Practice show the full collection. Opening a card previews the lesson in silence. Read & type, Talk with the coach and Show my work have separate entry points, permissions and cleanup, and share the learner's saved checkpoint.

| Phase | Status |
| --- | --- |
| Audit | Complete. At 390 × 844 only the paper dart was visible on initial Library entry. Selecting any card started regular practice. |
| Catalog, overview and labels | Implemented. The three bundled lessons and saved items use linked cards. Home offers resume when a learner has made progress. |
| Routing and sessions | Implemented. Mode-specific URLs and controllers share a checkpoint. The photo check belongs to the eligible Live step. |
| Light surfaces and accessibility | Implemented. Native controls, dialogs and Workshop follow the light theme. Saved or shared lessons open their overview. |
| Verification | Production build and all 65 unit tests pass. Chrome tested 28 screen/viewport combinations and eleven automated accessibility scans. At 390 × 844 all three starter titles fit. Controlled tests covered text silence, previously enabled spoken feedback, read-only previews, explicit device permissions, Live transport and cleanup, saved imports, and keyboard Back. |

The visual review used the [unslop skill by Damir Sokolovsky](https://github.com/heydamir/unslop). Rich lesson artwork identifies each activity. A light canvas, visible keyboard focus and text labels carry throughout the app. Testing included a dark OS preference, Hindi and right-to-left Urdu. Manual macOS VoiceOver evaluation is outstanding.

## Previous interface

Home offers two immediate actions. Start Live uses the selected lesson. The YouTube action opens the same importer available from Lessons and puts the cursor in the URL field. The current lesson and tools follow below. On Language & voice the learner chooses a language before reading the sample reply. Help opens with example requests, and Workshop keeps publishing and practice setup visible while secondary tools expand individually.

Chrome checks at 1440 × 900 and 390 × 844 counted the visible controls in Home’s main content before and after the change. Desktop went from nine to five. Mobile went from five to three. In the same paper-dart lesson, active mobile Practice went from 2,817 to 1,914 pixels tall. The exact coach reply is available on demand when it repeats the written instruction in manual practice. Eleven automated accessibility scans reported zero violations. Keyboard checks covered YouTube dialog focus, filters and disclosures. Device integration used simulated media.

## Earlier Live-first learner experience

Home introduces the coach and shows what it can see, say and remember. Start live coaching opens the selected lesson’s device panel directly from Home, Lessons or Practice. Learners can check their devices locally before connecting. Language & voice previews a checkpoint reply in the selected language. The tutorial importer shows Source, Review and Saved as learners move through the workflow.

## Learner navigation and language

Home presents the selected lesson, YouTube import, Live coaching and links to the recorder, workshop and paper-dart photo check. Lessons has a dedicated URL with filters for all lessons, saved tutorials and work in progress. Opening a card resumes its own checkpoint. The importer’s library action navigates to the saved card. Language & voice has its own page, and every language picker explains which part of the experience it controls. Chrome verified desktop and phone navigation, imported lessons surviving reload, and switching between Hindi, Urdu and English. [Feature guide and setup](../../README.md)

## Live input verification

- Camera and microphone controls request the chosen device immediately. Both work locally before starting Google Live. Closing the panel releases the media tracks.
- Chrome on the presenter’s Windows laptop received moving 640 × 480 video in both physical-device checks. The checks counted 2,560 and 2,240 microphone samples, blocked outbound media and verified that the tracks ended. A separate browser regression verified permission recovery, busy and missing devices, and uninterrupted microphone packets when speaker playback was suspended. To repeat in a local Chrome installation with Playwright available, set `HUNARSETU_LOCAL_DEVICES=1` and run `node tests/live-local-devices.cjs`.
- The separate Google test used a generated camera image and the recorded Hindi question “मैं कहाँ तक पहुँचा था?” The coach answered the checkpoint question aloud and identified the blue circle on the left and the red square on the right in Hindi. To repeat with the configured Google credential and Playwright, set `HUNARSETU_TEST_CHART=1` and run `node tests/live-coach-hindi-cloud.cjs`.

## Learner studio revision

| Work | Status |
| --- | --- |
| Home and library | Complete. The importer opens directly from Home and includes the URL field and an independent lesson-language choice. New tutorials appear first with source thumbnails, and each opens its own saved position. |
| Save and repeat imports | Complete. The confirmation offers the library, practice or another import. Chrome saved two lessons, restored both after refresh, and reused the existing lesson for an equivalent URL. |
| Voice and replay | Complete. Live now has a spoken welcome, independent reply language, a camera-optional microphone, repeated playback of a completed answer and a native audio player for a suspended browser speaker. Real Chrome microphone input produced a Hindi answer and two matching replays. A regular Hindi narration returned a 14.38-second, 24 kHz waveform, while a fresh script hit a model quota. The independent Google native-audio fallback read the uncached first knot instruction in Hindi with an exact transcript match. Two calls returned identical audio from one synthesis. The browser exposes the completed Live reply for replay during and after the session. |
| Verification | The real DaveHax shirt-folding tutorial produced five Hindi steps with source anchors at 8, 12, 28, 35 and 37 seconds in the full browser run. Closing and reopening after finishing step one resumed at step two. The home passed desktop/mobile axe checks including Hindi and Urdu. The reproducible release workflow checks a clean Docker startup with no credentials. |

A real spoken Hindi rehearsal asked “मैं कहाँ तक पहुँचा था?” on a fresh paper-dart lesson. The coach checked the stored position and answered “आप पहले चरण पर हैं और आपने अभी तक कोई भी चरण पूरा नहीं किया है।” Chrome rendered 4.40 seconds of audio. Both replays matched the original audio chunks. The input was a prerecorded Hindi voice through a test microphone. The test measured browser output, so the presenter's physical microphone, speaker volume and room acoustics still need hands-on rehearsal.

Seven independent uncached readings of the short Hindi knot instruction passed transcript and waveform verification. A regression forces one wrong number and checks that only a corrected reading can reach the speaker. Both readings share the original deadline. The rehearsal of the cached Hindi paper-dart instruction measured 345,120 audio samples and three browser playbacks from one network request.

## Approved implementation · HunarSetu

Shubham approved both features and the proposed command-led defaults. The product is now branded HunarSetu, a voice-first guide for turning real procedures into conversations. The existing desktop folder, GitHub project, shared URLs and learner records stay compatible.

| Phase | Status | Resume point |
| --- | --- | --- |
| 1. Baseline and scope | Complete | Existing data and old URLs retained. New home routes into the same revision-aware learner store. Cloud model list includes the native Live model. No billing configuration was changed. |
| 2. Live practice | Complete | Google Live receives microphone audio and recent work-surface images, responds with native speech and readable captions, and invokes guarded local checkpoint actions. Mute, camera off, interruption, reconnect, device cleanup and quota feedback are implemented. |
| 3. Tutorial import | Complete | A supported public YouTube tutorial or supplied captions become editable, source-linked steps. Save/reopen, deduplication by source and language, WebVTT/SRT/plain text and a curated gardening example are integrated. |
| 4. Studio design | Complete | Branded learner home, lesson-specific Three.js studies and the studio instrument are shipped with static renders and 11-language live/import interfaces. |
| 5. Integration and QA | Complete | A single Chrome run used real Google for both public YouTube import and Live coaching, saved a learner confirmation, restored step two after reload and reopened the cached lesson. The deterministic Chrome test covers the same data flow. |
| 6. Release | Packaged | Checked-in production bundles, credential-free startup, Docker Compose, example configuration and handoff. The latest remote clean-start result is linked under verification. The submission video, deck and portal are separate presentation tasks. |

### Recorded verification

The release passed 60 JavaScript tests and 70 backend tests. The hosted Linux job built a fresh Docker image and checked startup with no API key, timestamped transcript import and the bundled models. [Docker run for the feature release](https://github.com/Immortal-CyberGuy/HunarSetu/actions/runs/46282171394).

- A real Google Live session in Chrome received a synthetic microphone question and a public two-corner paper-fold photograph through a file-backed camera. Chrome played native speech and displayed the matching caption. No private recording was used.
- A full Chrome rehearsal imported “How to Sow Aubergine Seeds” from a public YouTube URL, generated five steps, opened a real Google Live session, asked about step one, and said through the typed channel “I finished this step. Please mark it complete.” The coach saved step one, and reopening the lesson showed step two. Pasting the short URL a second time used the saved lesson without another import request.
- The public Royal Horticultural Society tutorial produced five steps with video anchors at 20, 37, 57, 108 and 123 seconds in one real extraction. A separate supplied-caption run produced Hindi instructions while preserving source timestamps. Generated wording and boundaries can vary by run.
- The isolated import browser test covered the curated example, unavailable public video, subtitle file, editable preview, source time links, reload, cache reuse and Urdu right-to-left layout. The backend tests separately covered a provider quota response and a submission without credentials.
- Fresh Chrome profiles open the paper dart. A profile with a saved knot lesson retained its selected revision and attempt identifier. Explicit lesson links and practice in temporary storage were also checked.
- The home and both dialogs passed the automated axe WCAG A/AA checks in Chrome. The responsive studio was inspected at 320, 390 and desktop widths. The media test used synthetic inputs. Manual rehearsal with the presenter's actual phone, microphone and speaker remains open.
- The shipped English transcript fallback accepts explicit actions. Link-only analysis and live media require a supported Google project with quota. The old single-photo exercise is also available from the paper-dart lesson.

[Clean-checkout Docker and keyless tests on GitHub Actions](https://github.com/Immortal-CyberGuy/HunarSetu/actions/workflows/verify.yml?query=branch%3Amain) · [Setup and browser test instructions](../engineering-handoff.md).

The following sections preserve the approved design and its original baseline. The table above tracks the implementation.

## What you should be able to do

Paste a tutorial link and get a sequence you can practise without writing any steps. Put the phone on a stand, start a live session, and say “Look at the fold on my left. Is that what the instructor meant?” Talim uses the camera view, your question and the current step. You can interrupt, switch languages, hear the instruction again, jump to the relevant part of the tutorial or resume after a break.

Today the shipped app supports one still at a time at step two of the paper dart. Its text instructions, illustrated examples, manual controls and local checkpoints work without Google. A previous live test received a 429 from speech synthesis. The recent “try again in 18 hours” message is a provider cooldown. That message alone does not identify which other models are available.

## 1. Live camera and voice

**Start and stop.** Choose a lesson and tap **Start live coaching**. A single explanation tells you that sound and sampled camera frames go to Google while the session is active. The practice screen shows the live preview, current step, connection status, mic and camera controls, reply text and **End live session**. Tapping stop or leaving the session releases the devices. After that initial consent, asking a question requires no capture or send button.

**What happens at the workbench.** Keep the paper still and ask “What do I fold next?” The coach responds using a recent frame. If the tip is under your hand, it asks you to uncover it. You can interrupt with “Wait, explain in Hindi” while it is speaking. “Look at mine” requests advice. “I finished that fold” records completion locally. A camera observation alone never records completion. The proposed default is to speak when addressed and wait while the learner works. The existing still-photo check remains available for people who prefer it.

**Google integration.** Use Gemini Live for a bidirectional session with streamed microphone audio, sampled video, native voice replies and an output transcript for the reply panel. The device can show a smooth preview; Google currently accepts up to one image frame per second. Use short-lived, server-issued credentials with the permanent key kept in FastAPI. Preserve a local step checkpoint through quota failures, interruptions and reconnects. Do not store raw camera or mic streams in Talim. Google Cloud Vision is a separate image-annotation service useful for tasks such as reading printed labels. No OCR dependency is proposed for folding. [Gemini Live](https://ai.google.dev/gemini-api/docs/live) · [Video input and interruptions](https://ai.google.dev/gemini-api/docs/live-guide) · [Session management](https://ai.google.dev/gemini-api/docs/live-session) · [Ephemeral credentials](https://ai.google.dev/gemini-api/docs/ephemeral-tokens) · [Cloud Vision features](https://docs.cloud.google.com/vision/docs/features-list)

**Limits and feedback.** Check Live model entitlement and usable quota after approval as the first integration test. Show which operation is limited, the provider’s retry time if supplied, and the controls still available. A failed voice session must leave the lesson open at the same step. Extra keys from one Google project share quotas. A Live session uses native audio and may have a different quota from the current speech endpoint. Live access still needs verification with this project. [Google rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)

## 2. A YouTube tutorial becomes a lesson automatically

1. Paste a single tutorial URL. Normalize supported YouTube watch, short and share links to a video ID. For an eligible public video, use Gemini’s documented YouTube input to derive a timestamped working transcript from the narration. Label the source **AI-derived from video narration**. For exact caption wording, also accept a pasted transcript or a supplied subtitle file. YouTube’s official caption download requires permission to edit that particular video. A public link does not grant it. [Gemini YouTube input, currently in preview](https://ai.google.dev/gemini-api/docs/video-understanding#youtube) · [YouTube caption permissions](https://developers.google.com/youtube/v3/docs/captions/download)
2. Extract the instructor’s actual actions in order. Preserve quantities, units, orientation, materials, prerequisites and cautions when the source gives them. Each step has a short spoken instruction, its source segment or caption span, and an optional visible cue. For “fold it like this,” use the corresponding demonstration only if it clearly resolves the action, and label that evidence **shown in video**. Flag missing or contradictory information. A supplied transcript without timing gets text references.
3. Show the resulting lesson immediately. The learner can start, inspect the source moment or correct the draft. Writing and dividing the steps by hand is optional. Save the generated lesson and its source reference, with independent progress. Opening it again or saying “repeat” reuses the saved lesson.
4. Handle private, unlisted, unavailable, nonprocedural and silent videos explicitly. Offer transcript input for a link the service cannot open. For silent footage, offer clearly labeled visual derivation when there are demonstrable steps. A talk without a procedure gets an explanation. The importer should never produce a plausible invented procedure just to fill the screen.

## How the features connect

A saved tutorial lesson works with manual practice or voice. In Live mode, Talim receives the current instruction and relevant source cue. For example, “Is the logo facing the right way?” is answerable if the instructor showed where the logo goes and the learner’s camera shows it. “Has the glue dried?” requires a physical check by the learner. The existing paper-dart checkpoint has tested visual examples. Other tutorials need their own evidence before making equally specific claims.

## Delivery checkpoints after approval

| Phase | Deliverable and acceptance test | Current status |
| --- | --- | --- |
| 1. Verify provider access | Open a short Live session, hear and read a reply, and analyze one eligible public tutorial. Record Live, speech and import availability separately, including retry information. | Approved |
| 2. Live paper-dart coach | Use real camera and mic on localhost or HTTPS. Test one fold, two folds, a covered corner, interruption, language switch, stop and reconnect. Measure time from the end of the question to the first audible response. Confirm progress only changes on an intended command. | Approved |
| 3. Tutorial importer | Try a clear procedural tutorial, a non-instructional video, an unavailable link and supplied captions. Check each extracted step against its source, verify numbers and order, and reopen a saved lesson without another analysis call. | Approved |
| 4. Integrated release | Paste a link, start the generated lesson, ask about the current work on camera, repeat a step in another language, close and resume. Confirm that the public Docker build still opens without keys. Update this file with tests, limitations and the release revision. | Approved |

**Proposed approval:** Build both features with command-led Gemini Live coaching and automatic, source-linked lesson extraction for eligible public YouTube tutorials. Keep the camera quiet between questions by default. Decisions still open to the owner are whether the coach should volunteer corrections while watching, and whether exact YouTube captions must be mandatory instead of accepting a clearly labelled generated transcript.
