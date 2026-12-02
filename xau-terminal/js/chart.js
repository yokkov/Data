/* XAU/USD neon candlestick chart (canvas, no dependencies). */
(function (root) {
  'use strict';

  const COLORS = {
    grid: 'rgba(168, 85, 247, 0.10)',
    horizon: 'rgba(236, 72, 153, 0.18)',
    up: '#39ff88',
    down: '#ff3d7f',
    ema20: '#22d3ee',
    ema50: '#c084fc',
    zone: 'rgba(34, 211, 238, 0.12)',
    zoneEdge: 'rgba(34, 211, 238, 0.55)',
    sl: '#ff3d7f',
    tp: '#39ff88',
    text: '#c4b5fd',
    priceTag: '#f5d06f',
    liquidity: 'rgba(245, 208, 111, 0.55)',
    position: '#f5d06f',
  };
  const PAD = { top: 16, right: 74, bottom: 22, left: 8 };
  const VISIBLE = 96;

  function NeonChart(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = { candles: [], ema20: [], ema50: [], setup: null };
    const ro = new ResizeObserver(() => this.render());
    ro.observe(canvas.parentElement);
  }

  NeonChart.prototype.update = function (state) {
    this.state = state;
    this.render();
  };

  NeonChart.prototype.resize = function () {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  };

  NeonChart.prototype.render = function () {
    const { w, h } = this.resize();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);
    drawHorizon(ctx, w, h);

    const all = this.state.candles;
    if (!all || all.length === 0) return;
    const start = Math.max(0, all.length - VISIBLE);
    const candles = all.slice(start);
    const e20 = this.state.ema20.slice(start);
    const e50 = this.state.ema50.slice(start);
    const lv = this.state.setup && this.state.setup.levels;

    const prices = candles.flatMap((c) => [c.h, c.l]);
    if (lv) prices.push(lv.stopLoss, lv.tp2);
    let max = Math.max.apply(null, prices);
    let min = Math.min.apply(null, prices);
    const pad = (max - min) * 0.06 || 1;
    max += pad; min -= pad;

    const plotW = w - PAD.left - PAD.right;
    const plotH = h - PAD.top - PAD.bottom;
    const y = (p) => PAD.top + ((max - p) / (max - min)) * plotH;
    const step = plotW / VISIBLE;
    const x = (i) => PAD.left + i * step + step / 2;

    drawGrid(ctx, w, h, min, max, y);
    if (lv) drawLevels(ctx, w, lv, y);
    drawLiquidity(ctx, w, this.state.liquidity || [], y, min, max);
    if (this.state.position) {
      const p = this.state.position;
      hLine(ctx, w, y(p.entry), COLORS.position, 'POSITION ' + p.direction + ' @ ' + p.entry.toFixed(2) + (p.tp1Hit ? ' · SL=BE' : ''), []);
    }
    drawLine(ctx, e50, x, y, COLORS.ema50);
    drawLine(ctx, e20, x, y, COLORS.ema20);
    drawCandles(ctx, candles, x, y, step);
    drawPriceTag(ctx, w, candles[candles.length - 1].c, y);
  };

  function drawHorizon(ctx, w, h) {
    const horizonY = h * 0.62;
    const g = ctx.createLinearGradient(0, horizonY - 60, 0, h);
    g.addColorStop(0, 'rgba(236, 72, 153, 0)');
    g.addColorStop(0.35, 'rgba(236, 72, 153, 0.06)');
    g.addColorStop(1, 'rgba(124, 58, 237, 0.10)');
    ctx.fillStyle = g;
    ctx.fillRect(0, horizonY - 60, w, h - horizonY + 60);

    ctx.strokeStyle = COLORS.horizon;
    ctx.lineWidth = 1;
    const vx = w / 2;
    for (let i = -12; i <= 12; i++) {
      ctx.beginPath();
      ctx.moveTo(vx + i * 6, horizonY);
      ctx.lineTo(vx + i * w * 0.12, h);
      ctx.stroke();
    }
    for (let k = 1; k <= 7; k++) {
      const yy = horizonY + Math.pow(k / 7, 2) * (h - horizonY);
      ctx.globalAlpha = 0.35 + k * 0.08;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(w, yy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawGrid(ctx, w, h, min, max, y) {
    ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    const ticks = 6;
    for (let i = 0; i <= ticks; i++) {
      const p = min + ((max - min) * i) / ticks;
      const yy = y(p);
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(PAD.left, yy);
      ctx.lineTo(w - PAD.right, yy);
      ctx.stroke();
      ctx.fillStyle = COLORS.text;
      ctx.globalAlpha = 0.7;
      ctx.fillText(p.toFixed(2), w - PAD.right + 6, yy);
      ctx.globalAlpha = 1;
    }
  }

  function hLine(ctx, w, yy, color, label, dash) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.setLineDash(dash || []);
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(PAD.left, yy);
    ctx.lineTo(w - PAD.right, yy);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = color;
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(label, PAD.left + 6, yy - 7);
  }

  function drawLevels(ctx, w, lv, y) {
    const top = y(lv.entryZone[1]);
    const bot = y(lv.entryZone[0]);
    ctx.fillStyle = COLORS.zone;
    ctx.fillRect(PAD.left, top, w - PAD.left - PAD.right, bot - top);
    hLine(ctx, w, top, COLORS.zoneEdge, '', [2, 3]);
    hLine(ctx, w, bot, COLORS.zoneEdge, 'ZONE ' + lv.direction + ' ' + lv.entryZone[0] + '–' + lv.entryZone[1], [2, 3]);
    hLine(ctx, w, y(lv.stopLoss), COLORS.sl, 'SL ' + lv.stopLoss.toFixed(2), [6, 4]);
    hLine(ctx, w, y(lv.tp1), COLORS.tp, 'TP1 ' + lv.tp1.toFixed(2), [6, 4]);
    hLine(ctx, w, y(lv.tp2), COLORS.tp, 'TP2 ' + lv.tp2.toFixed(2), [2, 4]);
  }

  // Liquidity references are drawn only when they fall inside the visible price range.
  function drawLiquidity(ctx, w, levels, y, min, max) {
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    levels.forEach((l) => {
      if (l.price < min || l.price > max) return;
      const yy = y(l.price);
      ctx.save();
      ctx.strokeStyle = COLORS.liquidity;
      ctx.setLineDash([1, 5]);
      ctx.beginPath();
      ctx.moveTo(PAD.left, yy);
      ctx.lineTo(w - PAD.right, yy);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = COLORS.liquidity;
      const label = l.id + (l.partial ? '*' : '');
      ctx.fillText(label, w - PAD.right - ctx.measureText(label).width - 6, yy - 6);
    });
  }

  function drawLine(ctx, series, x, y, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    series.forEach((v, i) => (i === 0 ? ctx.moveTo(x(i), y(v)) : ctx.lineTo(x(i), y(v))));
    ctx.stroke();
    ctx.restore();
  }

  function drawCandles(ctx, candles, x, y, step) {
    const bodyW = Math.max(2, step * 0.6);
    candles.forEach((c, i) => {
      const color = c.c >= c.o ? COLORS.up : COLORS.down;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x(i), y(c.h));
      ctx.lineTo(x(i), y(c.l));
      ctx.stroke();
      const top = y(Math.max(c.o, c.c));
      const hgt = Math.max(1, Math.abs(y(c.o) - y(c.c)));
      ctx.globalAlpha = c.c >= c.o ? 0.85 : 0.95;
      ctx.fillRect(x(i) - bodyW / 2, top, bodyW, hgt);
      ctx.globalAlpha = 1;
    });
  }

  function drawPriceTag(ctx, w, price, y) {
    const yy = y(price);
    ctx.save();
    ctx.strokeStyle = COLORS.priceTag;
    ctx.setLineDash([1, 3]);
    ctx.beginPath();
    ctx.moveTo(PAD.left, yy);
    ctx.lineTo(w - PAD.right, yy);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = COLORS.priceTag;
    ctx.shadowColor = COLORS.priceTag;
    ctx.shadowBlur = 10;
    ctx.fillRect(w - PAD.right + 2, yy - 9, PAD.right - 4, 18);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#140926';
    ctx.font = '700 11px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(price.toFixed(2), w - PAD.right + 6, yy);
  }

  root.NeonChart = NeonChart;
})(window);
