#!/usr/bin/env node
// Capture a live page for rebuilding: rendered DOM, screenshots, assets,
// design tokens and a structural outline.
// Usage: node capture.mjs <url> [out-dir]
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

// Resolve Playwright via require() so a global/NODE_PATH install works as well as a local one.
let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('Playwright not found. Install it with: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}

const [, , url, outArg] = process.argv;
if (!url) {
  console.error('Usage: node capture.mjs <url> [out-dir]');
  process.exit(1);
}
const target = new URL(url);
const outDir = path.resolve(outArg || path.join('clone-output', target.hostname || 'local'));
const assetDir = path.join(outDir, 'assets');
await mkdir(assetDir, { recursive: true });

const ASSET_TYPES = new Set(['stylesheet', 'image', 'font', 'media']);
const MAX_ASSET_BYTES = 10 * 1024 * 1024;

const browser = await chromium.launch();
const assets = [];
const seen = new Set();
const pending = [];

async function saveResponse(res) {
  const req = res.request();
  if (!ASSET_TYPES.has(req.resourceType())) return;
  const u = res.url();
  if (seen.has(u) || u.startsWith('data:') || !res.ok()) return;
  seen.add(u);
  try {
    const body = await res.body();
    if (body.length > MAX_ASSET_BYTES) return;
    const base = path.basename(new URL(u).pathname).replace(/[^\w.-]/g, '_') || 'asset';
    const hash = createHash('sha1').update(u).digest('hex').slice(0, 8);
    const file = `${req.resourceType()}/${hash}-${base}`.slice(0, 180);
    await mkdir(path.join(assetDir, path.dirname(file)), { recursive: true });
    await writeFile(path.join(assetDir, file), body);
    assets.push({ url: u, type: req.resourceType(), file: `assets/${file}`, bytes: body.length,
      contentType: res.headers()['content-type'] || '' });
  } catch { /* body unavailable (redirect, aborted); skip */ }
}

async function autoScroll(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
}

async function open(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('response', r => { pending.push(saveResponse(r)); });
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  } catch (e) {
    const msg = e.message.split('\n')[0];
    if (!/Timeout/i.test(msg)) {
      // Real navigation failure (DNS, proxy/network policy, TLS): stop instead of capturing an error page.
      console.error(`Could not load ${url}: ${msg}`);
      if (/TUNNEL|PROXY|403/i.test(msg)) console.error('The host may be blocked by this environment\'s network policy.');
      await browser.close();
      process.exit(2);
    }
    console.warn(`networkidle not reached (${msg}); continuing with what loaded`);
  }
  await autoScroll(page);
  await page.waitForTimeout(800);
  await Promise.allSettled(pending);
  return { ctx, page };
}

// Desktop pass: DOM, tokens, structure, screenshot.
const { ctx, page } = await open({ width: 1440, height: 900 });
await page.screenshot({ path: path.join(outDir, 'screenshot-desktop.png'), fullPage: true });

const html = await page.evaluate(() => {
  const doc = document.documentElement.cloneNode(true);
  doc.querySelectorAll('script, noscript, iframe').forEach(n => n.remove());
  return '<!doctype html>\n' + doc.outerHTML;
});
await writeFile(path.join(outDir, 'page.html'), html);

const tokens = await page.evaluate(() => {
  const tally = {};
  const add = (k, v) => {
    if (!v || v === 'none' || v === 'normal' || v === '0px' || v === 'rgba(0, 0, 0, 0)') return;
    (tally[k] ??= {})[v] = (tally[k][v] || 0) + 1;
  };
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const s = getComputedStyle(el);
    add('color', s.color);
    add('backgroundColor', s.backgroundColor);
    add('borderColor', s.borderTopWidth !== '0px' ? s.borderTopColor : '');
    add('fontFamily', s.fontFamily);
    add('fontSize', s.fontSize);
    add('fontWeight', s.fontWeight);
    add('lineHeight', s.lineHeight);
    add('borderRadius', s.borderRadius);
    add('boxShadow', s.boxShadow);
    add('gap', s.gap);
    for (const p of ['paddingTop', 'paddingLeft', 'marginTop', 'marginBottom']) add('spacing', s[p]);
  }
  const out = {};
  for (const [k, m] of Object.entries(tally)) {
    out[k] = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 15)
      .map(([value, count]) => ({ value, count }));
  }
  const b = getComputedStyle(document.body);
  out.body = { color: b.color, backgroundColor: b.backgroundColor, fontFamily: b.fontFamily, fontSize: b.fontSize };
  out.documentHeight = document.documentElement.scrollHeight;
  return out;
});
await writeFile(path.join(outDir, 'tokens.json'), JSON.stringify(tokens, null, 2));

const structure = await page.evaluate(() => {
  const text = el => (el.innerText || '').replace(/\s+/g, ' ').trim();
  const sel = 'header, nav, main > *, section, footer, [role=banner], [role=contentinfo]';
  const blocks = [...document.querySelectorAll(sel)].filter(
    el => !el.parentElement.closest(sel) || el.parentElement.tagName === 'MAIN');
  return {
    title: document.title,
    lang: document.documentElement.lang,
    meta: Object.fromEntries([...document.querySelectorAll('meta[name], meta[property]')]
      .map(m => [m.getAttribute('name') || m.getAttribute('property'), m.content])),
    sections: blocks.map(el => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        tag: el.tagName.toLowerCase(), id: el.id || undefined,
        classes: el.className && typeof el.className === 'string' ? el.className.slice(0, 120) : undefined,
        box: { y: Math.round(r.top + scrollY), height: Math.round(r.height), width: Math.round(r.width) },
        display: s.display, background: s.backgroundColor,
        headings: [...el.querySelectorAll('h1,h2,h3,h4')].slice(0, 12)
          .map(h => `${h.tagName.toLowerCase()}: ${text(h).slice(0, 120)}`),
        links: [...el.querySelectorAll('a, button')].slice(0, 25).map(a => text(a).slice(0, 60)).filter(Boolean),
        images: [...el.querySelectorAll('img, svg')].length,
        textSample: text(el).slice(0, 400),
      };
    }),
  };
});
await writeFile(path.join(outDir, 'structure.json'), JSON.stringify(structure, null, 2));
await ctx.close();

// Mobile pass: screenshot (also catches responsive-only assets).
const mobile = await open({ width: 390, height: 844 });
await mobile.page.screenshot({ path: path.join(outDir, 'screenshot-mobile.png'), fullPage: true });
await mobile.ctx.close();
await browser.close();

await writeFile(path.join(outDir, 'assets.json'), JSON.stringify(assets, null, 2));
console.log(`Captured ${url} -> ${outDir}`);
console.log(`  sections: ${structure.sections.length}, assets: ${assets.length}, height: ${tokens.documentHeight}px`);
