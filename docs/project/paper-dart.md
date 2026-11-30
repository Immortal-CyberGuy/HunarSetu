# Paper dart visual coaching · implementation and handoff

## Outcome and scope

Build a complete learner-led A4 paper-dart lesson in the existing HunarSetu app. At the top-corner checkpoint a learner can say “look at mine” or use a button, explicitly allow a still photo, and ask what to do next. The coach uses visible evidence. One corner folded, both folded, and an obscured or unsupported view need distinct responses. A photo never marks a step complete. Keep the current English and Hindi lessons, button-only review, language preference, exact written reply, API-only voice and saved progress working. The demo illustrates verification during hands-on training in a small workshop.

## Phase register

| Phase | State | Evidence / next action |
| --- | --- | --- |
| 1. Baseline and plan | Complete | Baseline main at 1f06824. Inspected existing learner voice, lesson registration, browser entry, build and CI. Feature contract and test cases are below. |
| 2. Paper dart lesson and visual references | Complete | Six stages, 66 localized captions across 11 languages, six Three.js scenes/posters, three learner-facing reference diagrams plus a fourth reference for an advanced fold, English export recordings, direct link and library integration. Twelve targeted library/transfer/view tests passed. |
| 3. Server photo analysis | Complete | server/fold_check.py validates and strips JPEG metadata with Pillow, sends one API request and independently gates each corner, visibility, stage and silhouette. It returns approved guidance in 11 languages and a speech ticket. |
| 4. Learner camera workflow and presentation | Complete | Chrome camera suite passed consent, capture, preview, retake, cancel, permission denial, keyless examples, quota handling, spoken/typed/button entry and progress preservation. Live capture is limited to step 2. All six steps survived reload. Desktop 1440 × 960 and mobile 390 × 844 were inspected. |
| 5. Integration and verification | Complete | 49 JS and 60 backend tests passed. Live Gemini passed all eight controlled cases in the final run. The real browser camera pipeline displayed the exact cloud reply. Live audio synthesis returned 429 in the final check. |
| 6. Handoff | Complete | The [README](../../README.md), [engineering handoff](../engineering-handoff.md), [learner coach guide](../learner-coach.md) and [submission tracker](submission-tracker.md) include the new workflow. Use the GitHub Actions verification history for the published Docker build. Remaining field and submission work is listed below. |

## Acceptance

- Open the new lesson through the normal learner home or a direct link and finish from first fold to wings using buttons or the existing voice flow.
- In a supported browser, a learner deliberately requests a check, sees the work area, chooses one still to share, and can cancel. Stop the camera when finished or on exit.
- Hold the spoken question and lesson state constant. One visible fold should prompt the remaining corner, two should prompt the next fold, and insufficient evidence should prompt a better view.
- A configured cloud service produces real assessment. On failure or absent credentials, the learner can read the lesson and continue. Provide an explicitly labeled keyless walkthrough if demo examples are included.
- Persist the last confirmed step as before. Treat photos as transient and avoid automatic completion. Log reproducible automated tests and any real-camera or provider test that remains open.

## Verification record · 29 November 2026

- Production assets built with npm run build. The final JavaScript suite passed 49 tests and the Python backend suite passed 60 tests.
- Chromium exercised the camera permission and capture path with a synthetic device at :3032, local retakes, no upload before Send, accessibility on a 390 px viewport, all three controlled response branches, unavailable service, spoken-ticket replay and unchanged progress. Provider responses in this browser test are simulated.
- Entry point: /?course=paper-dart. Revision: paper-dart-v1. Backend contract: POST /api/learner/fold-check. Physical-photo checks can be repeated with scripts/check_dart_photos.py.

- First live provider trial on six independent-source images scored 5/6. Both visible states and a flat sheet were classified correctly. A solid object covering the right corner was mistaken for one folded corner. Separate visible-corner evidence fixed that failure. An additional later-stage dart initially produced a false positive, which prompted the fourth reference and a separate silhouette check. Inputs were two tutorial images, one flat-sheet example, two one-corner composites and one deliberately occluded derivative. No physical webcam was accessed.

- The final live rerun matched all six expected states. Two additional Hindi cases (the opposite corner covered and a long, twice-folded nose) both returned unclear with Hindi guidance. One Chromium run used an independent photograph as a synthetic camera feed, made the real Gemini request and displayed the returned text at step 2 with progress unchanged. A separate synthetic spoken “Could you look at my paper fold?” was transcribed by the real service and routed to inspect.
- Negative and positive visual references were authored for Talim. The independent evaluation materials used [Origami.org’s tutorial](https://origami.org/origami-paper-plane-dart/) and [Fold ’N Fly’s paper dart](https://www.foldnfly.com/1.html). Six baseline images included two constructed single-corner views. Two more tested an occlusion and an advanced fold; these checks establish functionality on a small controlled set. No evaluation photographs are bundled with the app.
- The standalone camera-browser script covers simulated provider errors and successful cloud speech-ticket playback. In the final real provider check, the exact visible reply was correct and the speech service returned HTTP 429. Text and manual practice remained usable. Legacy studio validation passed eight automated accessibility scans, sixteen screen/viewport combinations, default 3D and poster fallback, and the existing multilingual learner browser suite.

## Reproduce and resume

1. Start the app per [the handoff](../engineering-handoff.md) and open [the paper-dart lesson](http://localhost:3000/?course=paper-dart). Use the first-step completion control to reach the camera checkpoint.
2. Run `npm run build`, `npm test` and `python -m unittest discover -s tests -p "backend*test.py"`. With Playwright and a Chromium browser available, run `node tests/fold-camera-browser.cjs` against the local server. The browser fixture substitutes model responses for repeatability.
3. For a genuine physical acceptance test, take two authorized JPEGs each of one folded corner, both folded corners and an obstructed view. Follow `python scripts/check_dart_photos.py --help` to run the six explicitly supplied photos through the configured provider. Repeat with the phone and lighting intended for the demo.
4. Verify that live speech is available before filming, update the demo and deck, and use the event portal to submit. The bench tests do not establish accuracy with a trainee in a real workshop.

## Resume instructions

Read this file first, then inspect only the files identified by the most recent checkpoint and git status. Update each phase when its work lands, including exact verification commands and unresolved issues. Never put credentials or learner photos in this tracker.
