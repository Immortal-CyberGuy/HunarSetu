# Asset and dependency credits

The six English teaching calls and bilingual status phrases were written for Talim Saathi. The six sample instructions, the continuous English example and the current spoken responses are synthetic studio recordings. The pattern illustrates the interface. Published teacher lessons play portions of the teacher’s original recording. Obtain the speaker's permission before sharing a recorded lesson.

The WAVs are bundled for predictable local playback. Regenerate the current clips with Python, `kokoro-onnx==0.5.0` and `python scripts/render_studio_audio.py --model kokoro-v1.0.int8.onnx --voices voices-v1.0.bin`. The build uses af_heart for English and hf_alpha for Hindi. The generator and weights are only used during asset preparation. Earlier short prompt fragments and test fixtures were rendered with eSpeak NG. [Kokoro model card](https://huggingface.co/hexgrad/Kokoro-82M) · [ONNX voice and model files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0). For recognition model sources and licensing consult the model manifest and [Vosk model catalogue](https://alphacephei.com/vosk/models).
## Studio visual references

The studio uses original illustrative carpet artwork. The field and border compositions draw on [The Met’s Kashmiri flower-and-trellis carpet](https://www.metmuseum.org/art/collection/search/451982). The rug is a visual study and does not encode the six sample audio calls. Interface references include the [shadcn/ui Radix dialog](https://ui.shadcn.com/docs/components/radix/dialog), [Motion accessibility guidance](https://motion.dev/docs/react-accessibility) and [Three.js on-demand rendering](https://threejs.org/manual/pages/rendering-on-demand.html). Bundled dependency notices are in [web/ui-dist/NOTICE.txt](web/ui-dist/NOTICE.txt).

The tabletop loom, yarn knots and paper strips are original Three.js models. Their geometry and materials also produce the local WebP previews. To refresh the previews after editing a model, run `npm run build`, then `node scripts/render-exhibits.cjs` with Playwright and Chromium available. Motion supplies the pointer tilt on devices with a fine pointer.

## Hindi learner lesson

The paper-strip exercise teaches the over-under pattern of plain weave. Its technical reference is NIOS Home Science, chapter 24, sections 24.2.1 and 24.2.2 and figure 24.12. Talim Saathi supplies an original four-step activity, captions and synthetic narration. The in-app lesson includes a direct link to the source. [NIOS · वस्त्र निर्माण](https://cdn.nios.ac.in/cms/documents/2020/Jul/01/321-H-Lesson-24.pdf)

The knot and paper-weaving lessons include Hindi and English source recordings. The paper-dart lesson includes six English source recordings for workshop playback and portable exports. The learner coach generates its speech using the configured API. Regenerate the library source recordings with the studio generation command and the additional flag `--learner-library`.

## Paper dart

Talim Saathi supplies an original six-step lesson based on a traditional paper dart. The eleven sets of instructions, staged Three.js meshes, and four fold diagrams (three learner-facing references and a later-stage comparison for the camera coach) were authored for this project. Recreate the reference images with `python scripts/render_dart_references.py` (Pillow) and the six scene posters with `node scripts/render-exhibits.cjs web/assets/studio paper-dart` after building the browser bundle. The corner diagrams illustrate known states and contain no learner captures.

## Kram Studio artwork

The editorial still life in `web/assets/studio/kram-studio-hero.webp` was generated for this project. The interactive studio instrument in `ui/studio-instrument.js` is original Three.js geometry. Its fallback image is rendered from the same model with `node scripts/render-exhibits.cjs web/assets/studio instrument`.
