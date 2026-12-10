const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 800, height: 800 } });
  await p.goto('file://' + process.cwd() + '/logo.svg');
  await p.screenshot({ path: 'logo.png' });
  const src = 'data:image/png;base64,' + fs.readFileSync('logo.png').toString('base64');
  await p.setViewportSize({ width: 800, height: 300 });
  await p.goto('about:blank');
  await p.setContent(`<body style="margin:0;background:#0f0f0f;display:flex;gap:40px;align-items:center;justify-content:center;width:800px;height:300px">
    <img src="${src}" style="width:176px;border-radius:50%">
    <img src="${src}" style="width:88px;border-radius:50%">
    <img src="${src}" style="width:36px;border-radius:50%"></body>`, { waitUntil: 'load' });
  await p.screenshot({ path: 'logo-apercu.png' });
  await b.close();
})();
