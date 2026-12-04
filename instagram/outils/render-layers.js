// Renders the text layers of one Reel to transparent 1080x1920 PNGs in <dir>/build/layers/.
// Reads <dir>/script.json (scenes[].id + scenes[].html), adds the shared gradient and end card.
// Usage: node render-layers.js ../reels/2026-12-05-exemple
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const END_CARD = `<div class="end">
  <h2>Abonne-toi pour comprendre <em>pourquoi tu fais ça</em></h2>
  <div class="handle">@pourquoitufaisca2026</div>
</div>`;

function buildPage(script) {
  // Font files are referenced relative to this folder; make them absolute for the page in build/.
  const css = fs.readFileSync(path.join(__dirname, 'gabarit.css'), 'utf8')
    .replace(/url\("polices\//g, `url("file://${path.join(__dirname, 'polices')}/`);
  const scenes = script.scenes
    .map((s) => `<div class="layer" id="${s.id}"><div class="text">${s.html}</div></div>`)
    .join('\n');
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="layer gradient" id="gradient"></div>
${scenes}
<div class="layer" id="fin">${END_CARD}</div>
</body></html>`;
}

(async () => {
  const dir = path.resolve(process.argv[2] || '.');
  const script = JSON.parse(fs.readFileSync(path.join(dir, 'script.json'), 'utf8'));
  const outDir = path.join(dir, 'build', 'layers');
  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(dir, 'build', 'scenes.html');
  fs.writeFileSync(htmlPath, buildPage(script));

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + htmlPath);
  await page.evaluate(() => document.fonts.ready);
  const layers = await page.$$('.layer');
  for (const layer of layers) {
    const id = await layer.getAttribute('id');
    await layer.screenshot({ path: path.join(outDir, `${id}.png`), omitBackground: true });
  }
  await browser.close();
  console.log(`rendered ${layers.length} layers into ${outDir}`);
})();
