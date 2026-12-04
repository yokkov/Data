// Renders each .layer of scenes.html to a transparent 1080x1920 PNG in build/layers/.
// Usage: node render-layers.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const outDir = path.join(__dirname, 'build', 'layers');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'scenes.html'));
  await page.evaluate(() => document.fonts.ready);
  const layers = await page.$$('.layer');
  for (const layer of layers) {
    const id = await layer.getAttribute('id');
    await layer.screenshot({ path: path.join(outDir, `${id}.png`), omitBackground: true });
  }
  await browser.close();
  console.log(`rendered ${layers.length} layers`);
})();
