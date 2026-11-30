# Using HunarSetu

Use this guide to record or import a lesson, choose a practice mode and take your saved work to another device. [Open the public studio](https://hunarsetu-studio.vercel.app/)

## Find your way around

HunarSetu uses a light interface in every system theme. On Home, **Record a lesson** opens the recorder and **Browse lessons** opens the library. A packing-counter example shows how a worker can resume after helping a customer. **Learn from YouTube** opens the tutorial importer, and the practice shelf links to lessons already available in the library. Existing progress adds a **Continue your lesson** link.

| Destination | What you can do there |
| --- | --- |
| [Lessons](https://hunarsetu-studio.vercel.app/#lessons) | Browse illustrated cards for built-in lessons and saved tutorials or recordings. Filter by all, saved tutorials or in-progress lessons. A card opens a silent overview with the outcome, source language, materials when known, and a step preview. |
| [Practice](https://hunarsetu-studio.vercel.app/#practice) | Pick a lesson or resume one with a checkpoint. Choose one of the three modes described below. |
| [Language & voice](https://hunarsetu-studio.vercel.app/#settings) | Choose the coach's reply language, check a written example and set speech output for voice practice. The importer separately chooses the saved lesson language. |
| [Practice help](https://hunarsetu-studio.vercel.app/#help) | Compare the three modes, learn how progress works and find privacy information. |
| [Lesson recorder](https://hunarsetu-studio.vercel.app/#teacher) · [Workshop](https://hunarsetu-studio.vercel.app/workshop.html) | Record, review and publish a lesson, manage local learners and share recorded lessons. |

### Choose how to practise

- **Read & type** opens a silent text session. Read the instruction, type questions, and finish steps with buttons. You can opt in to send written questions to Google. Your microphone and camera stay off. An explicitly opened teacher demonstration starts muted.
- **Talk with the coach** uses the microphone for turn-by-turn questions and spoken replies. The screen shows each reply as text. Set **Audio feedback** to text to mute output. If microphone access or the voice service is unavailable, choose **Continue by text**.
- **Show my work** opens Live setup. Enable either device to preview it locally, then connect to send the selected inputs. You can also connect with typing. The Live screen shows its connection state and exact replies. Ending Live releases its devices and connection.

All modes use the same checkpoint for a learner and lesson. Browsing, previewing and returning with Back or refreshing a mode page do not start the microphone, camera or audio. An explicit start or connection is required. Progress records which steps the learner confirmed and which regular practice instructions actually played.

### Choose a first lesson

| Built-in lesson | What to try |
| --- | --- |
| [Fold a paper dart](https://hunarsetu-studio.vercel.app/?course=paper-dart) | Follow six steps with a sheet of A4 paper. At step two use the camera to check the top corners. |
| [Plain weave: your first two rows](https://hunarsetu-studio.vercel.app/?course=hi-plain-weave) | Practise four Hindi instructions with paper strips and tape. Ask what the warp and weft are, then make two rows. The lesson draws on chapter 24 of NIOS Home Science. [Source](https://cdn.nios.ac.in/cms/documents/2020/Jul/01/321-H-Lesson-24.pdf) |
| [First knot pattern](https://hunarsetu-studio.vercel.app/?course=knot-practice) | Follow six short calls for coloured yarn. Mark four complete, hear group five and pause. On return, ask “Where was I?” to recover both the last completed group and the last one played. |

The built-in lessons have step-specific 3D exhibits, including a paper fold, a knot trainer and a plain-weave board. Drag or use the arrow keys to rotate them. Home resets the angle. A still view is available on devices without working WebGL.

## Turn a tutorial into a saved lesson

1. From Home or Lessons, open the tutorial importer. Paste a public link to one YouTube video. Watch, short and share links are supported. Alternatively, paste a transcript or upload a `.srt`, `.vtt` or `.txt` file. The example link lets you try the workflow.
2. Choose the **lesson language** and request the steps. For a video, Gemini analyses narration and demonstrated actions. For a supplied transcript, the importer uses the text and any timestamps you supplied. The review distinguishes supplied captions, interpreted narration and actions shown in the video.
3. Read the draft. Inspect the materials, each instruction, source references and any gaps the importer identified. Follow a timestamp back to the video where available. Edit the title and wording before selecting **Save to my lessons**.
4. From the save confirmation, choose **View lesson** for the silent overview, return to the library or import another tutorial. A saved video gets a library card with a source thumbnail where available. Reimporting the same public video in the same language reuses its saved copy. A different lesson language can have its own copy and progress.

The importer accepts up to **60,000 transcript characters**, **1,500 cues** and **2–24 actionable steps** per generated lesson. If Google cannot open a video, supply its transcript. With no key, the English extractor can keep clear action lines from supplied text. To try that path, select English and paste the following two instructions on separate lines.

```text
Fold the paper in half.
Press the crease down.
```

## Practise by voice, text or buttons

- **Follow the instruction.** Read the source wording, replay it, request a translation or ask the coach to explain a detail. A step can show a translated instruction alongside its original. A teacher’s demonstration opens at the matching step and closes back to the same place.
- **Speak naturally.** With Google processing enabled and microphone access granted, ask “Could you play that again?”, “What does this fold mean?” or “हो गया, अगला बताओ”. The coach can interpret mixed-language requests. The reply appears in text, and spoken feedback can be enabled and replayed. Questions can also be typed.
- **Manage your checkpoint.** “I’ve finished this step” marks it complete. “I haven’t finished, let me hear the next one” previews the next instruction. Ask “Where was I?”, go back, undo a completion, pause or resume. Replaying, translating or looking at a source leaves the completion count intact. A lesson finishes when all distinct steps have been marked complete.
- **Use it without cloud access.** Read the written steps and use the manual controls to move, confirm and resume. The bundled lessons include written steps in eleven languages. Full conversational interpretation and fresh speech synthesis need an available provider.

### Language choices

Each language selector pairs a script badge with native and localized names. The description beneath the selector explains whether the choice affects the coach’s spoken replies or the written tutorial.

| Choice | What it controls |
| --- | --- |
| **Coach reply language** in Language & voice or Live coaching | Choose a named language to keep replies in it, or use **Automatic** to follow the conversation. You can change it during a lesson. The learner interface also follows the effective language. |
| **Lesson language** in the YouTube importer | Controls the written instructions saved in that imported lesson. A Hindi import can come from an English video. Changing the coach’s reply language later preserves the saved source wording. |
| **Recording language** in the teacher recorder | Helps the local drafting tool interpret the teacher’s take. It supports automatic detection, English, Hindi and a pause-based workflow for other languages. |
| **Audio feedback** | Select spoken or text feedback for regular practice. The Live panel has separate microphone and camera switches, reply playback and a visible transcript. |

The learner language choices cover English, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi and Urdu. The bundled lesson texts are curated translations. Imported lessons, live speech and on-demand translations depend on the source and available model.

### Live camera and microphone

Open a lesson from the Library or Practice and choose **Show my work**. Choose **Enable camera** to see the local preview and **Enable microphone** to see the input-level meter. Allow the browser to use each selected device. You can try both controls before connecting to Google.

Choose **Connect to live coach** to share the inputs you enabled. Connecting with both devices off supports typed questions. The coach receives microphone audio and up to one camera frame per second when enabled. Point the camera at the work and ask “My corners look different. Which one should I adjust?” The coach can inspect the current view, read your checkpoint and act on explicit lesson commands. You can mute either device, type, interrupt a reply and replay its audio. Captions remain visible. The browser releases the devices when you end the session, close the panel or leave the page. A provider failure leaves the local device checks available.

**Paper-dart photo check.** At the second step, **Look at mine** offers a separate still-photo workflow. Capture the fold, review it and choose **Send photo**. The server strips metadata and sends the selected image with instructor references for comparison. An obscured fold can prompt a clearer angle. The comparison gives advice while completion remains the learner’s decision. The illustrated reference examples work without a key. [Paper-dart verification](project/paper-dart.md)

## Make and share a teacher-recorded lesson

1. Open the teacher recorder. Record a continuous explanation (up to **two minutes on the hosted demo** or **three minutes on Docker**), upload a supported audio file or try the English sample. Review up to six groups. The hosted demo splits at pauses and lets you enter captions. Docker also supports local English and Hindi transcription.
2. Preview the take, edit captions, move a boundary, split at the playhead or join neighbouring groups. Name and publish the lesson to save a revision. Under **Edit an existing lesson** you can replace a group recording and optionally record or attach an MP4 or WebM demonstration. Preview the clip before saving.
3. On a Docker host, go to Workshop, select the lesson and choose **Create learner link**. The server stores that published revision. Anyone with the link and access to the host can open and save it. Progress and inspection notes stay on the learner’s device. Sharing a later revision creates a separate link.
4. For a file handoff, expand **Lesson transfer** in Workshop and choose **Download lesson package** and import the JSON on the other device. Including a learner’s active attempt is an explicit export choice. Workshop transfer supports **one to six** recorded or supported bundled-audio groups, **8 MiB per media item** and **50 MiB per package**. YouTube-derived lessons belong to the local library and use the importer on another device.

Workshop also supports multiple named local learners, search, copying a motif, revision history, teacher inspection notes, checking personal English or Hindi command phrases and archiving a damaged attempt for a fresh start. Each learner has independent progress. Teacher observations are stored separately from learner confirmations.
