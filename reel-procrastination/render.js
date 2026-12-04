// Rend le Reel image par image (canvas) et l'encode en MP4 avec ffmpeg.
// Usage : node render.js [stills|video] [audio.wav]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const OUT = path.join(DIR, 'sortie');
const config = JSON.parse(fs.readFileSync(path.join(DIR, 'scenes.json'), 'utf8'));

async function main() {
  const mode = process.argv[2] || 'video';
  const audio = process.argv[3];
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto('file://' + path.join(DIR, 'reel.html'));
  await page.evaluate(() => document.fonts.load('900 90px "Inter Display"'));
  const total = await page.evaluate(s => window.setScenes(s), config.scenes);

  const grab = async t => {
    const url = await page.evaluate(tt => { window.render(tt); return document.getElementById('c').toDataURL('image/jpeg', 0.93); }, t);
    return Buffer.from(url.split(',')[1], 'base64');
  };

  if (mode === 'stills') {
    let acc = 0;
    for (const s of config.scenes) {
      fs.writeFileSync(path.join(OUT, `scene-${s.id}.jpg`), await grab(acc + s.dur * 0.75));
      acc += s.dur;
    }
  } else {
    const fps = config.fps;
    const frames = Math.ceil(total * fps);
    const args = ['-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-'];
    if (audio) args.push('-i', audio, '-c:a', 'aac', '-b:a', '192k', '-shortest');
    args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'medium', '-movflags', '+faststart', path.join(OUT, 'reel-procrastination.mp4'));
    const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] });
    for (let f = 0; f < frames; f++) {
      const buf = await grab(f / fps);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    await new Promise((res, rej) => ff.on('close', c => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))));
    console.log(`OK ${frames} images, ${total.toFixed(1)} s`);
  }
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
