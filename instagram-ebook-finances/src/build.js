// Génère le PDF de l'ebook et les visuels Instagram (PNG) à partir des HTML de src/.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WEEKS = 52;
const COLUMNS = 4;

function rows52() {
  const perCol = WEEKS / COLUMNS;
  const rows = [];
  for (let r = 1; r <= perCol; r++) {
    const cells = [];
    for (let c = 0; c < COLUMNS; c++) {
      const w = r + c * perCol;
      cells.push(`<td>${w}</td><td class="r">${w}</td><td>☐</td>`);
    }
    rows.push(`<tr>${cells.join('')}</tr>`);
  }
  return rows.join('\n');
}

const VISUAL_SOURCES = [
  { source: 'carrousels.html', dir: 'visuels' },
  { source: 'posts.html', dir: 'visuels/serie-2' },
  { source: 'decembre.html', dir: 'visuels/decembre' },
];

/** Capture chaque élément à id d'un fichier HTML en PNG + JPEG (Instagram n'accepte que le JPEG via l'API). */
async function renderVisuals(page, source, outDir) {
  fs.mkdirSync(path.join(outDir, 'jpg'), { recursive: true });
  await page.goto('file://' + path.join(__dirname, source));
  await page.$$eval('.grille', grids => grids.forEach(g => {
    g.innerHTML = Array.from({ length: 52 }, (_, i) => '<div>' + (i + 1) + '</div>').join('');
  }));
  const ids = await page.$$eval('[id]', els => els.map(e => e.id));
  for (const id of ids) {
    await page.$$eval('[id]', (els, keep) => els.forEach(e => { e.style.display = e.id === keep ? '' : 'none'; }), id);
    const el = page.locator('[id="' + id + '"]');
    await el.screenshot({ path: path.join(outDir, id + '.png') });
    await el.screenshot({ path: path.join(outDir, 'jpg', id + '.jpg'), type: 'jpeg', quality: 92 });
  }
  return ids.length;
}

async function main() {
  const browser = await chromium.launch();
  try {
    const html = fs.readFileSync(path.join(__dirname, 'ebook.html'), 'utf8').replace('ROWS52', rows52());
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({
      path: path.join(ROOT, 'ebook', 'Le-Plan-90-Jours.pdf'),
      format: 'A5', printBackground: true, preferCSSPageSize: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="font-size:7px;width:100%;text-align:center;color:#888;font-family:Arial">Le 25 du Mois · Le Plan 90 Jours · <span class="pageNumber"></span></div>',
    });

    const vis = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    let total = 0;
    for (const { source, dir } of VISUAL_SOURCES) {
      total += await renderVisuals(vis, source, path.join(ROOT, 'instagram', dir));
    }
    console.log('PDF + ' + total + ' visuels générés');
  } finally {
    await browser.close();
  }
}

main().catch(err => { console.error(err); process.exit(1); });
