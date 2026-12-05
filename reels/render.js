// Rend un Reel (dossier contenant reel.json) en MP4, ou une image par scène.
// Usage : node render.js <dossier> [video|stills]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

async function main() {
  const dir = path.resolve(process.argv[2]);
  const mode = process.argv[3] || 'video';
  const reel = JSON.parse(fs.readFileSync(path.join(dir, 'reel.json'), 'utf8'));
  const out = path.join(dir, 'sortie');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto('file://' + path.join(__dirname, 'engine.html'));
  await page.evaluate(() => document.fonts.load('900 90px "Inter Display"'));
  const total = await page.evaluate(r => window.setReel(r), reel);
  const grab = async t => {
    const url = await page.evaluate(tt => { window.render(tt); return document.getElementById('c').toDataURL('image/jpeg', 0.93); }, t);
    return Buffer.from(url.split(',')[1], 'base64');
  };
  if (mode === 'stills') {
    let acc = 0;
    for (const [i, s] of reel.scenes.entries()) { fs.writeFileSync(path.join(out, `scene-${i + 1}.jpg`), await grab(acc + s.dur * 0.8)); acc += s.dur; }
  } else {
    const fps = 30, frames = Math.ceil(total * fps);
    const audio = path.join(out, 'audio.wav');
    const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-'];
    if (fs.existsSync(audio)) args.push('-i', audio, '-c:a', 'aac', '-b:a', '192k', '-shortest');
    args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'medium', '-movflags', '+faststart', path.join(out, 'reel.mp4'));
    const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] });
    for (let f = 0; f < frames; f++) { const b = await grab(f / fps); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
    ff.stdin.end();
    await new Promise((res, rej) => ff.on('close', c => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))));
    console.log(`${path.basename(dir)} : ${frames} images, ${total.toFixed(1)} s`);
  }
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
