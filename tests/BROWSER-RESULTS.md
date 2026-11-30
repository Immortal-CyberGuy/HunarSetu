# Browser acceptance results

**27 November 2026 · Windows 10.0.26200 · Chromium Headless 149.0.7827.55 · Node 20.12.2**

The results in the table below describe the pre-redesign baseline. [The current studio verification records exact redesigned-browser outcomes, including the stress run cutoff and the separate passing checks.](../docs/validation.md#stress-and-failure-observations)

The full browser run of `node tests/ui-smoke.cjs` exited 0. It served the shipped front end and real packaged audio over localhost. Chromium supplied a test capture device, and the WebSocket recognizer returned controlled transcripts. This isolates browser state, permissions, audio playback and teacher recording. Recognition accuracy, workshop outcomes and adoption need separate evidence.

| Scenario | Observed result |
|---|---|
| Four confirmations and an interrupted fifth group | The app showed 4 confirmed and 5 last played. |
| Ten independent tab closes and new-tab reopens | 10/10 status queries correctly reported 4 confirmed and 5 played. Replaying five preserved the confirmation. |
| Negation and undo | The fixture utterance “abhi done nahi hua” left progress unchanged. Undo restored the prior group. |
| Teacher recording and revision | A Chromium test device produced a real MediaRecorder blob. A previous attempt retained its earlier revision and a new attempt selected the teacher clip. |
| Denied mic | Visible mic recovery and manual controls worked. Manual completion started the correct next clip. |
| Unavailable browser storage | The app required explicit selection of the temporary session. |
| Second tab | A same-origin Web Lock held in another page prevented a competing write. Releasing the lock permitted takeover. |
| Failure after confirmation | A 503 injected into the next clip left 1 confirmed and last call 1. Repeat successfully started 2 while confirmation remained 1. |
| Narrow layout and keyboard | The practice screen had no horizontal overflow at a 375 px width, including a CSS 200% zoom check. Keyboard Enter activated pause and navigated to Help. |
| Language and errors | Hindi settings applied. No uncaught page errors were recorded in the main workflow. |

A stress run had previously timed out waiting for microphone readiness during rapid reopen. The final implementation retries transient device acquisition and gives a recently closing tab one short lock-release grace period. The full ten-cycle run above passed after these changes.

To reproduce, install Playwright and its Chromium browser, then run the script. An existing Playwright library directory can be supplied via HUNARSETU_PLAYWRIGHT_MODULE. HUNARSETU_SMOKE_CYCLES controls the cycle count (default 10). HUNARSETU_CHROMIUM can select an installed compatible executable. The script launches an ephemeral localhost server, uses an isolated browser profile, and closes both after the run.