import { build } from 'esbuild';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AudioLines, BookOpen, Library, Mic, Settings2, Layers, Play, Keyboard, Box,
  CircleHelp, Grid2X2, LayoutGrid, Volume2, Check, RotateCcw, Repeat2, Pause,
  Headphones, Video, ChevronRight, CircleCheck, MapPin, SkipBack, Undo2, Eye, X,
} from 'lucide-react';

const project = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(project, 'web', 'ui-dist');
const catalog=JSON.parse(await fs.readFile(path.join(project,'web/assets/lessons/catalog.json'),'utf8'));
const lessonModule='// Generated from web/assets/lessons/catalog.json by npm run build.\n'
  +'export const plainWeave = '+JSON.stringify(catalog['hi-plain-weave-v1'],null,2)+';\n\n'
  +'export const knotPractice = '+JSON.stringify(catalog['sample-v1'],null,2)+';\n\n'
  +'export const paperDart = '+JSON.stringify(catalog['paper-dart-v1'],null,2)+';\n';
await fs.writeFile(path.join(project,'web/learner-lesson-text.js'),lessonModule);

const result = await build({
  absWorkingDir: project,
  entryPoints: { learner: 'web/app.js', studio: 'ui/studio.jsx', 'loom-scene': 'ui/loom-scene.js' },
  external: ['/ui-dist/loom-scene.js'],
  outdir: dist, bundle: true, format: 'esm', platform: 'browser',
  target: ['es2020'], minify: true, splitting: false, metafile: true,
  jsx: 'automatic', legalComments: 'none', charset: 'utf8',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.woff2': 'file' }, assetNames: 'fonts/[name]',
  banner: { js: '/*! Third-party notices: ./NOTICE.txt */' },
});

const icons = {
  'audio-lines': AudioLines, 'book-open': BookOpen, library: Library, mic: Mic,
  'settings-2': Settings2, layers: Layers, play: Play, keyboard: Keyboard, box: Box,
  'circle-help': CircleHelp, 'grid-2x2': Grid2X2, 'layout-grid': LayoutGrid,
  'volume-2': Volume2, check: Check, 'rotate-ccw': RotateCcw, 'repeat-2': Repeat2,
  pause: Pause, headphones: Headphones, video: Video, 'chevron-right': ChevronRight,
  'circle-check': CircleCheck, 'map-pin': MapPin, 'skip-back': SkipBack, 'undo-2': Undo2, eye: Eye, x: X,
};
const symbols = Object.entries(icons).map(([name, icon]) => {
  const markup = renderToStaticMarkup(createElement(icon));
  const drawing = markup.slice(markup.indexOf('>') + 1, markup.lastIndexOf('</svg>'));
  return `<symbol id="${name}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${drawing}</g></symbol>`;
});
await fs.writeFile(path.join(dist, 'icons.svg'),
  '<svg xmlns="http://www.w3.org/2000/svg">\n' + symbols.join('\n') + '\n</svg>\n');

const packageDirs = new Set();
for (const source of Object.keys(result.metafile.inputs)) {
  const match = source.replaceAll('\\', '/').match(/^(.*node_modules\/(@[^/]+\/[^/]+|[^/]+))\//);
  if (match) packageDirs.add(match[1]);
}
packageDirs.add('node_modules/lucide-react');
const notices = [];
for (const directory of [...packageDirs].sort()) {
  const base = path.resolve(project, directory);
  const manifest = JSON.parse(await fs.readFile(path.join(base, 'package.json'), 'utf8'));
  const licenses = (await fs.readdir(base)).filter(file => /^(licen[cs]e|ofl|copyright)(\.(txt|md|mit))?$/i.test(file));
  // The published 2.3.8 tarball omits its upstream MIT license.
  if (!licenses.length && manifest.name === 'react-remove-scroll-bar') {
    const text = await fs.readFile(path.join(project, 'ui/react-remove-scroll-bar-LICENSE.txt'), 'utf8');
    notices.push(manifest.name + ' ' + manifest.version + '\n' + text.trim());
    continue;
  }
  if (!licenses.length) throw new Error('Missing bundled license for ' + directory);
  for (const file of licenses.sort()) {
    const license = await fs.readFile(path.join(base, file), 'utf8');
    notices.push(manifest.name + ' ' + manifest.version + '\n' + license.trim());
  }
}
notices.push('shadcn/ui Dialog, adapted from https://ui.shadcn.com/r/styles/new-york-v4/dialog.json\n' +
  (await fs.readFile(path.join(project, 'ui/shadcn-LICENSE.txt'), 'utf8')).trim());
await fs.writeFile(path.join(dist, 'NOTICE.txt'), notices.join('\n\n' + '='.repeat(72) + '\n\n') + '\n');
console.log('Built studio controls, 3D scene, fonts, icon sprite and third-party notices.');
