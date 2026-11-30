const {developerSetting} = require('./developer-settings.cjs');
// Render the learner's Three.js scenes as static WebP previews.
// An optional directory argument sends the files elsewhere for comparison.
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium } = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');

const web = path.resolve(__dirname, '..', 'web');
const output = process.argv[2] ? path.resolve(process.argv[2]) : path.join(web, 'assets', 'studio');
const exhibits = [
  { variant: 'instrument', steps: 1, width: 840, height: 560 },
  { variant: 'loom', steps: 1, width: 1080, height: 720 },
  { variant: 'knots', steps: 6, width: 810, height: 540 },
  { variant: 'paper-dart', steps: 6, width: 810, height: 540 },
  { variant: 'plain-weave', steps: 4, width: 810, height: 540 },
];

function createPreviewServer() {
  return http.createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/') {
      const html = '<!doctype html><title>Weaving exhibit renderer</title><div id="stage" style="position:relative"></div>';
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
      return;
    }

    const filename = path.resolve(web, '.' + pathname);
    if (!filename.startsWith(web + path.sep) || path.extname(filename) !== '.js') {
      response.writeHead(404).end();
      return;
    }
    try {
      const script = await fs.readFile(filename);
      response.writeHead(200, { 'content-type': 'text/javascript' }).end(script);
    } catch {
      response.writeHead(404).end();
    }
  });
}

// Playwright runs this function inside the preview page.
async function renderExhibit({ variant, steps, width, height }) {
  const { mountLoom } = await import('/ui-dist/loom-scene.js');
  const stage = document.querySelector('#stage');
  stage.style.width = width + 'px';
  stage.style.height = height + 'px';
  stage.dataset.scene = variant;
  stage.dataset.step = '1';

  const dispose = mountLoom(stage, { poster: true });
  try {
    const canvas = stage.querySelector('canvas');
    if (!canvas || canvas.width !== width || canvas.height !== height) {
      throw new Error('Unexpected poster dimensions for ' + variant);
    }

    const images = [];
    for (let step = 1; step <= steps; step++) {
      if (step > 1) dispose.updateStep(step);
      const bitmap = canvas.toDataURL('image/webp', 0.93);
      const prefix = 'data:image/webp;base64,';
      if (!bitmap.startsWith(prefix) || bitmap.length < 4000) {
        throw new Error('No scene image for ' + variant + ' step ' + step);
      }
      images.push(bitmap.slice(prefix.length));
    }
    return images;
  } finally {
    dispose();
  }
}

async function main() {
  await fs.mkdir(output, { recursive: true });
  const server = createPreviewServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  let browser;
  try {
    browser = await chromium.launch({
      executablePath: developerSetting('CHROMIUM') || undefined,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'],
    });
    const page = await browser.newPage({
      viewport: { width: 1120, height: 760 },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    });
    await page.goto('http://127.0.0.1:' + server.address().port + '/');

    for (const exhibit of exhibits.filter(item => !process.argv[3] || item.variant === process.argv[3])) {
      const images = await page.evaluate(renderExhibit, exhibit);
      const base = exhibit.variant === 'instrument' ? 'hunarsetu-instrument' : 'atelier-' + exhibit.variant;
      for (const [index, encoded] of images.entries()) {
        const step = index + 1;
        const filename = exhibit.steps === 1 ? base : base + '-' + step;
        const image = Buffer.from(encoded, 'base64');
        await fs.writeFile(path.join(output, filename + '.webp'), image);
        if (exhibit.steps > 1 && step === exhibit.steps) {
          await fs.writeFile(path.join(output, base + '.webp'), image);
        }
        console.log(filename, image.length + ' bytes');
      }
    }
  } finally {
    try {
      await browser?.close();
    } finally {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
