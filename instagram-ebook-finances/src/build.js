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

async function main() {
  fs.mkdirSync(path.join(ROOT, 'instagram', 'visuels', 'jpg'), { recursive: true });
  const browser = await chromium.launch();
  try {
    const html = fs.readFileSync(path.join(__dirname, 'ebook.html'), 'utf8').replace('ROWS52', rows52());
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({
      path: path.join(ROOT, 'ebook', 'Le-Plan-90-Jours.pdf'),
      format: 'A5', printBackground: true, preferCSSPageSize: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="font-size:7px;width:100%;text-align:center;color:#888;font-family:Arial">L\'Argent Clair · Le Plan 90 Jours · <span class="pageNumber"></span></div>',
    });

    const vis = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    await vis.goto('file://' + path.join(__dirname, 'carrousels.html'));
    const ids = await vis.$$eval('[id]', els => els.map(e => e.id));
    for (const id of ids) {
      await vis.$$eval('[id]', (els, keep) => els.forEach(e => { e.style.display = e.id === keep ? '' : 'none'; }), id);
      const el = vis.locator('#' + id);
      await el.screenshot({ path: path.join(ROOT, 'instagram', 'visuels', id + '.png') });
      // Instagram (API) n'accepte que le JPEG pour les images.
      await el.screenshot({ path: path.join(ROOT, 'instagram', 'visuels', 'jpg', id + '.jpg'), type: 'jpeg', quality: 92 });
    }
    console.log('PDF + ' + ids.length + ' visuels générés');
  } finally {
    await browser.close();
  }
}

main().catch(err => { console.error(err); process.exit(1); });
