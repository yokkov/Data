// Rendu canvas : chandeliers XAU/USD, horizon synthwave discret, niveaux SMC et setup actif.
const COLORS = Object.freeze({
  bg: '#080410', grid: 'rgba(184,41,234,0.10)', horizon: 'rgba(184,41,234,0.16)', axis: '#9b8db5',
  up: '#00ff9d', down: '#ff2a6d', cyan: '#00f0ff', violet: '#b829ea', amber: '#ffc857', text: '#e9e2f7',
});
const AXIS_W = 78;
const PAD_TOP = 16;
const PAD_BOTTOM = 22;
const CANDLE_STEP = 8;
const MAX_VISIBLE = 160;
const MAX_POOLS_PER_SIDE = 4;
const FONT = '11px "JetBrains Mono", ui-monospace, monospace';

function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

function drawHorizon(ctx, w, h) {
  const horizonY = h * 0.62;
  const vanishX = (w - AXIS_W) / 2;
  ctx.save();
  ctx.strokeStyle = COLORS.horizon;
  ctx.lineWidth = 1;
  for (let k = 1; k <= 9; k += 1) {
    const y = horizonY + (h - horizonY) * ((k / 9) ** 2);
    ctx.globalAlpha = 0.25 + k * 0.05;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w - AXIS_W, y); ctx.stroke();
  }
  for (let k = -12; k <= 12; k += 1) {
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.moveTo(vanishX + k * 6, horizonY); ctx.lineTo(vanishX + k * 90, h); ctx.stroke();
  }
  const glow = ctx.createLinearGradient(0, horizonY - 40, 0, horizonY + 4);
  glow.addColorStop(0, 'rgba(184,41,234,0)');
  glow.addColorStop(1, 'rgba(184,41,234,0.10)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = glow;
  ctx.fillRect(0, horizonY - 40, w - AXIS_W, 44);
  ctx.restore();
}

function priceBounds(visible, analysis) {
  let hi = Math.max(...visible.map((c) => c.h));
  let lo = Math.min(...visible.map((c) => c.l));
  const plan = analysis?.plan;
  if (plan) {
    const span = hi - lo;
    [plan.stop, plan.tp1, plan.tp2, plan.zoneTop, plan.zoneBottom].forEach((v) => {
      if (Number.isFinite(v) && v < hi + span && v > lo - span) { hi = Math.max(hi, v); lo = Math.min(lo, v); }
    });
  }
  const pad = (hi - lo) * 0.06 || 1;
  return { hi: hi + pad, lo: lo - pad };
}

function niceStep(range) {
  const raw = range / 6;
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
}

function drawGrid(ctx, w, y, bounds) {
  const step = niceStep(bounds.hi - bounds.lo);
  ctx.font = FONT;
  ctx.textBaseline = 'middle';
  for (let p = Math.ceil(bounds.lo / step) * step; p <= bounds.hi; p += step) {
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath(); ctx.moveTo(0, y(p)); ctx.lineTo(w - AXIS_W, y(p)); ctx.stroke();
    ctx.fillStyle = COLORS.axis;
    ctx.fillText(p.toFixed(2), w - AXIS_W + 8, y(p));
  }
}

function drawCandles(ctx, visible, x, y) {
  const bodyW = Math.max(2, CANDLE_STEP - 3);
  visible.forEach((c, i) => {
    const color = c.c >= c.o ? COLORS.up : COLORS.down;
    const cx = x(i);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(cx, y(c.h)); ctx.lineTo(cx, y(c.l)); ctx.stroke();
    const top = y(Math.max(c.o, c.c));
    const hgt = Math.max(1, Math.abs(y(c.o) - y(c.c)));
    ctx.globalAlpha = c.c >= c.o ? 0.85 : 0.95;
    ctx.fillRect(cx - bodyW / 2, top, bodyW, hgt);
    ctx.globalAlpha = 1;
  });
}

function hLine(ctx, w, yPos, color, label, { dash = [], width = 1 } = {}) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(0, yPos); ctx.lineTo(w - AXIS_W, yPos); ctx.stroke();
  ctx.setLineDash([]);
  if (label) {
    ctx.font = FONT;
    const tw = ctx.measureText(label).width + 10;
    ctx.fillStyle = 'rgba(8,4,16,0.85)';
    ctx.fillRect(w - AXIS_W - tw - 4, yPos - 9, tw, 18);
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w - AXIS_W - tw + 1, yPos);
  }
  ctx.restore();
}

function box(ctx, x0, x1, yTop, yBottom, color, alpha, label) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x0, yTop, x1 - x0, Math.max(1, yBottom - yTop));
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = color;
  ctx.strokeRect(x0, yTop, x1 - x0, Math.max(1, yBottom - yTop));
  if (label) { ctx.font = FONT; ctx.fillStyle = color; ctx.textBaseline = 'top'; ctx.fillText(label, x0 + 4, yTop + 2); }
  ctx.restore();
}

function drawStructure(ctx, w, a, x, y, offset, inView) {
  const xi = (idx) => x(Math.max(0, idx - offset));
  const right = w - AXIS_W;
  const nearest = (type) => a.pools.filter((p) => p.type === type && inView(p.price))
    .sort((p, q) => Math.abs(p.price - a.price) - Math.abs(q.price - a.price)).slice(0, MAX_POOLS_PER_SIDE);
  [...nearest('BSL'), ...nearest('SSL')].forEach((p) => {
    hLine(ctx, w, y(p.price), p.type === 'BSL' ? 'rgba(0,240,255,0.55)' : 'rgba(255,42,109,0.55)', `${p.type} ${p.label}`, { dash: [2, 4] });
  });
  if (a.range && inView(a.range.eq)) hLine(ctx, w, y(a.range.eq), 'rgba(184,41,234,0.7)', 'EQ 50%', { dash: [6, 4] });
  if (a.fvg) box(ctx, xi(a.fvg.index), right, y(a.fvg.top), y(a.fvg.bottom), COLORS.violet, 0.16, 'FVG');
  if (a.ob) box(ctx, xi(a.ob.index), right, y(a.ob.top), y(a.ob.bottom), COLORS.amber, 0.08, 'OB');
  if (a.sweep && a.sweep.index >= offset) {
    const sx = xi(a.sweep.index);
    const isBsl = a.sweep.side === 'BSL';
    const sy = isBsl ? y(a.sweep.extreme) - 8 : y(a.sweep.extreme) + 8;
    ctx.fillStyle = isBsl ? COLORS.down : COLORS.up;
    ctx.beginPath();
    ctx.moveTo(sx, sy + (isBsl ? 6 : -6)); ctx.lineTo(sx - 5, sy - (isBsl ? 2 : -2)); ctx.lineTo(sx + 5, sy - (isBsl ? 2 : -2));
    ctx.fill();
    ctx.font = FONT; ctx.textBaseline = 'middle';
    ctx.fillText('SWEEP', sx + 8, sy);
  }
  if (a.mss && a.mss.index >= offset) {
    ctx.save(); ctx.strokeStyle = COLORS.text; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(xi(a.mss.index) - 30, y(a.mss.level)); ctx.lineTo(xi(a.mss.index) + 6, y(a.mss.level)); ctx.stroke();
    ctx.setLineDash([]); ctx.fillStyle = COLORS.text; ctx.font = FONT; ctx.fillText(a.mss.type, xi(a.mss.index) + 8, y(a.mss.level));
    ctx.restore();
  }
}

function drawPlan(ctx, w, plan, y) {
  if (!plan) return;
  const right = w - AXIS_W;
  box(ctx, right * 0.55, right, y(plan.zoneTop), y(plan.zoneBottom), COLORS.cyan, 0.12, 'ENTRY ZONE');
  hLine(ctx, w, y(plan.stop), COLORS.down, `SL ${plan.stop.toFixed(2)}`, { width: 1.5 });
  hLine(ctx, w, y(plan.tp1), COLORS.up, `TP1 ${plan.tp1.toFixed(2)}`, { dash: [8, 4] });
  hLine(ctx, w, y(plan.tp2), COLORS.up, `TP2 ${plan.tp2.toFixed(2)}`, { width: 1.5 });
}

function drawLastPrice(ctx, w, price, y) {
  const yPos = y(price);
  hLine(ctx, w, yPos, 'rgba(233,226,247,0.35)', '', { dash: [1, 3] });
  ctx.fillStyle = COLORS.cyan;
  ctx.fillRect(w - AXIS_W + 2, yPos - 10, AXIS_W - 4, 20);
  ctx.fillStyle = COLORS.bg;
  ctx.font = `600 ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(price.toFixed(2), w - AXIS_W + 8, yPos);
}

function drawHover(ctx, w, h, hover, visible, x, y) {
  if (!hover) return;
  const i = Math.round((hover.x - CANDLE_STEP / 2) / CANDLE_STEP);
  const c = visible[i];
  if (!c) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(0,240,255,0.35)';
  ctx.setLineDash([2, 3]);
  ctx.beginPath(); ctx.moveTo(x(i), 0); ctx.lineTo(x(i), h); ctx.moveTo(0, hover.y); ctx.lineTo(w - AXIS_W, hover.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = FONT;
  ctx.fillStyle = 'rgba(8,4,16,0.9)';
  ctx.fillRect(6, 6, 330, 20);
  ctx.fillStyle = COLORS.text;
  ctx.textBaseline = 'middle';
  const time = new Date(c.t).toISOString().slice(5, 16).replace('T', ' ');
  ctx.fillText(`${time}Z  O ${c.o.toFixed(2)} H ${c.h.toFixed(2)} L ${c.l.toFixed(2)} C ${c.c.toFixed(2)}`, 12, 16);
  ctx.restore();
}

/** Crée le graphique ; retourne { render(candles, analysis) }. */
export function createChart(canvas) {
  let last = { candles: [], analysis: null };
  let hover = null;
  const draw = () => {
    const { ctx, width: w, height: h } = setupCanvas(canvas);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    drawHorizon(ctx, w, h);
    const { candles, analysis } = last;
    if (!candles.length) return;
    const count = Math.min(MAX_VISIBLE, Math.floor((w - AXIS_W - 10) / CANDLE_STEP), candles.length);
    const offset = candles.length - count;
    const visible = candles.slice(offset);
    const bounds = priceBounds(visible, analysis);
    const y = (p) => PAD_TOP + (bounds.hi - p) / (bounds.hi - bounds.lo) * (h - PAD_TOP - PAD_BOTTOM);
    const x = (i) => i * CANDLE_STEP + CANDLE_STEP / 2;
    const inView = (p) => p <= bounds.hi && p >= bounds.lo;
    drawGrid(ctx, w, y, bounds);
    if (analysis?.ready) drawStructure(ctx, w, analysis, x, y, offset, inView);
    drawCandles(ctx, visible, x, y);
    if (analysis?.ready) drawPlan(ctx, w, analysis.plan, y);
    drawLastPrice(ctx, w, visible[visible.length - 1].c, y);
    drawHover(ctx, w, h, hover, visible, x, y);
  };
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    hover = { x: e.clientX - r.left, y: e.clientY - r.top };
    draw();
  });
  canvas.addEventListener('pointerleave', () => { hover = null; draw(); });
  new ResizeObserver(draw).observe(canvas);
  return {
    render(candles, analysis) {
      last = { candles, analysis };
      draw();
    },
  };
}
