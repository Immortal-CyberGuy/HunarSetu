# Studio interface validation

## Default interactive models, 29 November 2026

The learner’s home loom, knot trainer and Hindi paper-weaving board mount their Three.js scene automatically when visible. Dragging and arrow keys rotate each model. Home resets the angle. Chrome verified one canvas per active exhibit, no continuous rendering while idle, preserved camera angle when advancing the lesson, and an accessible matching illustration after WebGL loss or a failed graphics-module download. Practice also advanced on a simulated phone with WebGL disabled. Eight axe scans reported zero violations. Sixteen screen and viewport combinations fit, including additional Urdu checks at 320 CSS pixels.

The home loom has a beam handwheel and removable-looking wooden weaving comb. The knot study includes a winding card in the working yarn colour, and the paper board has a ruler and registration marks. The fallback images are generated from these same models. [Desktop](../evidence/learner-home.png) · [Mobile](../evidence/learner-mobile.png) · [Knot study](../evidence/learner-practice.png) · [Paper weaving](../evidence/weave-step-two.png).

## Learner models, 29 November 2026

In Chromium, all three Three.js scenes rendered and responded to pointer drag, arrow keys and the Home key. The six knot steps and four paper-weaving steps have individual stills. The graphics tests checked step changes, renderer disposal, WebGL context loss and fallback with WebGL disabled. The desktop preview tilted with a fine pointer and stopped tilting when reduced motion was enabled.

The integrated browser suite passed eight axe accessibility scans, sixteen screen and viewport combinations, and a 320-pixel Urdu right-to-left practice session. The learner could rotate the model, finish a step and keep the camera angle while the step changed. Rotation and camera reset preserved the saved checkpoint. The desktop and mobile captures use 1440 × 1000 and 390 × 844 browser viewports. [Learner home](../evidence/learner-home.png) · [Mobile home](../evidence/learner-mobile.png) · [Knot practice](../evidence/learner-practice.png) · [Hindi paper-weaving step](../evidence/weave-step-two.png).

## Previous studio checks

Tested on 27 November 2026 using the Windows Desktop checkout. The screenshots below show the application with its bundled artwork, fonts and icons.

[Desktop at 1440 × 1000](../evidence/studio-desktop.png) · [Mobile viewport at 390 × 844](../evidence/studio-mobile.png)

| Check | Observed result |
|---|---|
| Screen accessibility | axe-core 4.11.0 reported zero violations of the selected WCAG 2.0/2.1 A and AA rules across eight scans. These covered desktop home, command dialog, practice, teacher recorder, help, workshop, a broken learner link and mobile home. Manual screen-reader acceptance remains open. |
| Responsive layout | Home, teacher, help and workshop each fit widths of 320, 375, 768 and 1280 CSS pixels. All four navigation links fit their container. The phone screenshot was rendered in a browser viewport. |
| Keyboard and languages | Enter opened the command reference, Tab stayed inside, and Escape restored focus. Switching the app reply language switched the guide to Hindi. Opening the guide paused practice. Reduced-motion mode was enabled for these checks. |
| On-demand 3D | A pointer drag and the arrow keys changed the rendered image. Home restored the original view. Closing removed the canvas. Blocking the renderer download, losing the WebGL context or starting without WebGL left the still preview usable. |
| Local assets | The tested interface requested no cross-origin resources and reported no uncaught JavaScript errors. The Python service delivers the checked-in frontend bundle. |
| Browser compatibility | Chromium 149 and Microsoft Edge 158 completed manual practice, confirmation and reload recovery in traced runs. Other runs exposed intermittent local audio-output stalls. In the installed Firefox 60 the old loading screen hung. Both entry points now show a tested update prompt. Current Firefox, Safari and physical phone hardware were not available for acceptance. |

## Reproduce

Run `npm ci`, then `npm run build`. The committed frontend assets allow normal app startup without a Node build. For development browser tests, install Playwright and its Chromium as described in [release validation](validation.md).

- `node tests/studio-ui.cjs` opens a temporary loopback server. Set `TALIM_STUDIO_URL=http://127.0.0.1:3000/` to audit the running Python service instead. The successful eight-scan run used this service and exercised actual playback after the 3D checks. `TALIM_SCREENSHOTS` can point to an output folder.
- `node tests/loom-scene.cjs` exercises actual WebGL input, graphical reset and disposal. The test serves the built scene on its own loopback port.
- `node tests/browser-startup.cjs` verifies the running app, including manual practice and both capability gates. `TALIM_CHROMIUM` selects a compatible installed browser executable.

[Speech, recovery, recording, sharing, backend and Docker evidence](validation.md) · [Local dependency notices](../web/ui-dist/NOTICE.txt)
