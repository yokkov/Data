// Renders the text layers of one Reel to transparent 1080x1920 PNGs in <dir>/build/layers/.
// "Choc + karaoké" style: each scene's voice-over text is shown as big captions, a few words at a
// time, with the word being spoken highlighted in yellow. One PNG is rendered per spoken word;
// build-reel.py times them against the voice clip.
// Reads <dir>/script.json: scenes[].id, scenes[].voix, optional scenes[].kicker and optional
// scenes[].sous_titres (caption text when it must differ from the spoken text, e.g. « 1927 »).
// Writes <id>-NNN.png per word, <id>.json (the words and their PNGs), gradient.png and fin.png.
// Usage: node render-layers.js ../reels/2026-12-05-exemple
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const MAX_CHUNK_CHARS = 24; // about two lines of capitals at 104px
const SOFT_BREAK_CHARS = 12; // a comma ends the chunk once it holds this many characters

// Account branding (handle, end card text, accent colour) comes from comptes.json, picked by
// script.json "compte" ("psycho" by default).
const ACCOUNTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'comptes.json'), 'utf8'));
const accountOf = (script) => {
  const name = script.compte || 'psycho';
  if (!ACCOUNTS[name]) throw new Error(`unknown "compte": ${name}`);
  return ACCOUNTS[name];
};
const endCard = (account) => `<div class="end">
  <h2>${account.fin_titre}</h2>
  <div class="handle">${escapeHtml(account.handle)}</div>
</div>`;

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Splits the narration into short caption chunks, breaking after sentence punctuation.
function chunkWords(text) {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const chunks = [];
  let current = [];
  const length = (list) => list.join(' ').length;
  for (const word of words) {
    if (current.length && length([...current, word]) > MAX_CHUNK_CHARS) {
      chunks.push(current);
      current = [];
    }
    current.push(word);
    const hardStop = /[.?!:…»]$/.test(word);
    const softStop = /[,;]$/.test(word) && length(current) >= SOFT_BREAK_CHARS;
    if (hardStop || softStop) {
      chunks.push(current);
      current = [];
    }
  }
  if (current.length) chunks.push(current);
  return chunks;
}

function captionHtml(chunk, active) {
  const words = chunk.map((w, i) => {
    const state = i < active ? 'past' : i === active ? 'on' : 'next';
    return `<span class="w ${state}">${escapeHtml(w)}</span>`;
  });
  return `<div class="caption">${words.join(' ')}</div>`;
}

function buildFrames(script) {
  const frames = [];
  const manifests = {};
  for (const scene of script.scenes) {
    const kicker = scene.kicker ? `<div class="kicker">${escapeHtml(scene.kicker)}</div>` : '';
    const words = [];
    chunkWords(scene.sous_titres || scene.voix).forEach((chunk, c) => {
      chunk.forEach((word, i) => {
        const id = `${scene.id}-${String(words.length).padStart(3, '0')}`;
        frames.push({ id, html: `<div class="karaoke">${kicker}${captionHtml(chunk, i)}</div>` });
        words.push({ word, chunk: c, file: `${id}.png` });
      });
    });
    manifests[scene.id] = words;
  }
  return { frames, manifests };
}

function buildPage(frames, account) {
  // Font files are referenced relative to this folder; make them absolute for the page in build/.
  const css = fs.readFileSync(path.join(__dirname, 'gabarit.css'), 'utf8')
    .replace(/url\("polices\//g, `url("file://${path.join(__dirname, 'polices')}/`)
    .replace(/--yellow: #[0-9a-fA-F]+;/, `--yellow: ${account.accent};`);
  const layers = frames.map((f) => `<div class="layer" id="${f.id}">${f.html}</div>`).join('\n');
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="layer gradient" id="gradient"></div>
${layers}
<div class="layer" id="fin">${endCard(account)}</div>
</body></html>`;
}

(async () => {
  const dir = path.resolve(process.argv[2] || '.');
  const script = JSON.parse(fs.readFileSync(path.join(dir, 'script.json'), 'utf8'));
  const missing = script.scenes.filter((s) => !s.voix || !s.voix.trim()).map((s) => s.id);
  if (missing.length) throw new Error(`scenes without "voix": ${missing.join(', ')}`);

  const outDir = path.join(dir, 'build', 'layers');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const { frames, manifests } = buildFrames(script);
  for (const [id, words] of Object.entries(manifests)) {
    fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify(words, null, 1));
  }
  const htmlPath = path.join(dir, 'build', 'scenes.html');
  fs.writeFileSync(htmlPath, buildPage(frames, accountOf(script)));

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
