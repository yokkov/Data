#!/usr/bin/env node
// Visual diff between an original (URL, HTML file, or PNG) and a clone (URL or HTML file).
// Usage: node compare.mjs <original> <clone> [out-dir]
// Writes <viewport>-original.png, <viewport>-clone.png, <viewport>-diff.png and prints mismatch %.
// A PNG original is compared at every viewport, so pass a URL/HTML for per-viewport results.
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Resolve Playwright via require() so a global/NODE_PATH install works as well as a local one.
let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('Playwright not found. Install it with: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}

const [, , original, clone, outArg] = process.argv;
if (!original || !clone) {
  console.error('Usage: node compare.mjs <original-url|file.html|file.png> <clone-url|file.html> [out-dir]');
  process.exit(1);
}
const outDir = path.resolve(outArg || 'clone-diff');
await mkdir(outDir, { recursive: true });

const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const toUrl = s => (/^(https?|file):/.test(s) ? s : pathToFileURL(path.resolve(s)).href);

const browser = await chromium.launch();

async function shoot(src, viewport) {
  if (src.toLowerCase().endsWith('.png') && existsSync(src)) return readFile(src);
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(toUrl(src), { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(500);
  const buf = await page.screenshot({ fullPage: true });
  await ctx.close();
  return buf;
}

// Pixel comparison runs inside the browser via canvas, so no extra npm deps are needed.
async function diff(a, b) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const result = await page.evaluate(async ([a64, b64]) => {
    const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const [ia, ib] = await Promise.all([load('data:image/png;base64,' + a64), load('data:image/png;base64,' + b64)]);
    const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
    const px = img => { const c = new OffscreenCanvas(w, h); const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0); return g.getImageData(0, 0, w, h).data; };
    const da = px(ia), db = px(ib);
    const out = new OffscreenCanvas(w, h), og = out.getContext('2d'), od = og.createImageData(w, h);
    let bad = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      const gray = (da[i] + da[i + 1] + da[i + 2]) / 3 * 0.3 + 178;
      if (d > 48) { bad++; od.data.set([255, 0, 64, 255], i); }
      else od.data.set([gray, gray, gray, 255], i);
    }
    og.putImageData(od, 0, 0);
    const blob = await out.convertToBlob({ type: 'image/png' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { mismatch: bad / (w * h), sizes: [[ia.width, ia.height], [ib.width, ib.height]], png: btoa(s) };
  }, [a.toString('base64'), b.toString('base64')]);
  await ctx.close();
  return result;
}

for (const [name, vp] of Object.entries(VIEWPORTS)) {
  const [a, b] = await Promise.all([shoot(original, vp), shoot(clone, vp)]);
  await writeFile(path.join(outDir, `${name}-original.png`), a);
  await writeFile(path.join(outDir, `${name}-clone.png`), b);
  const r = await diff(a, b);
  await writeFile(path.join(outDir, `${name}-diff.png`), Buffer.from(r.png, 'base64'));
  const [oa, ob] = r.sizes;
  console.log(`${name.padEnd(8)} mismatch ${(r.mismatch * 100).toFixed(1)}%  original ${oa[0]}x${oa[1]}  clone ${ob[0]}x${ob[1]}`);
}
await browser.close();
console.log(`Diff images in ${outDir}`);
