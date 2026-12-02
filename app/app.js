/* Neonwave Copy Terminal — UI layer. All trading is simulated by engine.js. */
(function () {
  'use strict';
  const E = window.NeonEngine;
  const $ = (id) => document.getElementById(id);

  const TICK_MS = 2600;
  const MIN_TRADE_SOL = 0.01;
  const LOG_MAX = 60;
  const GAUGE_MAX_ROI = 3;

  const ui = { running: false, timer: null, rng: null, state: null, token: null, startedAt: null };

  // ---------- formatting ----------
  const usd = (v, signed) => {
    const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (!signed) return '$' + s;
    return (v >= 0 ? '+$' : '-$') + s;
  };
  const compact = (v) => (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : String(v));
  const hhmm = (d) => d.toTimeString().slice(0, 5);
  const hhmmss = (d) => d.toTimeString().slice(0, 8);

  function readSettings() {
    const num = (id, min, max, fallback) => {
      const v = Number($(id).value);
      return Number.isFinite(v) && v >= min && v <= max ? v : fallback;
    };
    return {
      startSol: num('startSol', 0.1, 1000, 2),
      sizePct: num('sizePct', 1, 100, 25),
      solUsd: num('solUsd', 1, 10000, 150),
      seed: Math.floor(num('seed', 1, 2 ** 31, 1842)),
    };
  }

  // ---------- log ----------
  function log(kind, symbol, detail) {
    const row = document.createElement('div');
    [hhmmss(new Date()), kind, symbol, detail].forEach((text, i) => {
      const span = document.createElement('span');
      span.textContent = text;
      if (i === 1) span.className = 'k';
      row.appendChild(span);
    });
    const box = $('log');
    box.appendChild(row);
    while (box.children.length > LOG_MAX) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  }

  function toast(text, pillText, good) {
    $('toast').textContent = text;
    const pill = $('toastPill');
    pill.hidden = !pillText;
    if (pillText) {
      pill.textContent = pillText;
      pill.className = 'pill ' + (good ? 'up' : 'down');
    }
  }

  // ---------- render ----------
  function renderStats() {
    const st = E.computeStats(ui.state);
    const good = st.pnlUsd >= 0;
    $('equity').textContent = usd(st.equityUsd);
    $('pnlBig').textContent = usd(st.pnlUsd, true);
    $('pnlBig').className = 'pnl-big ' + (good ? 'up' : 'down');
    $('pnlPct').textContent = (good ? '▲ +' : '▼ ') + st.pnlPct + '%';
    $('pnlPct').className = 'pill solid ' + (good ? 'up' : 'down');
    $('athChip').hidden = !st.isAth;
    $('solBal').textContent = '◎ ' + ui.state.balanceSol.toFixed(3) + ' SOL';
    $('roiText').textContent = st.roi.toFixed(2) + '×';
    const whole = (v) => (v >= 0 ? '+$' : '-$') + Math.round(Math.abs(v)).toLocaleString('en-US');
    $('best').textContent = st.bestUsd === null ? '—' : whole(st.bestUsd);
    $('worst').textContent = st.worstUsd === null ? '—' : whole(st.worstUsd);
    $('winrate').textContent = st.winRate === null ? '—' : Math.round(st.winRate * 100) + '%';
    $('copied').textContent = String(st.tradeCount);
    drawGauge(st.roi);
    drawChart();
  }

  function renderToken(token, sizeSol) {
    const res = E.evaluateFilters(token);
    $('sym').textContent = token.symbol;
    $('mc').textContent = 'MC $' + compact(token.marketCap);
    $('vol').textContent = '$' + compact(token.volume24h);
    $('txns').textContent = compact(token.txns24h);
    $('smart').textContent = token.smartWallets + ' wallets';
    $('size').textContent = sizeSol.toFixed(2) + ' SOL';
    const list = $('checks');
    list.innerHTML = '';
    res.checks.forEach((c) => {
      const li = document.createElement('li');
      li.textContent = c.label;
      if (!c.ok) li.className = 'bad';
      list.appendChild(li);
    });
    $('verdict').textContent = res.passed ? '→ COPY' : '→ SKIP (filtre)';
    $('verdict').className = 'verdict ' + (res.passed ? 'up' : 'down');
    return res;
  }

  function drawGauge(roi) {
    const g = $('gaugeTicks');
    const ticks = 28;
    const filled = Math.round(Math.min(Math.max(roi / GAUGE_MAX_ROI, 0), 1) * ticks);
    let html = '';
    for (let i = 0; i < ticks; i += 1) {
      const a = Math.PI * (0.75 + (1.5 * i) / (ticks - 1));
      const x1 = 60 + Math.cos(a) * 40, y1 = 56 + Math.sin(a) * 40;
      const x2 = 60 + Math.cos(a) * 50, y2 = 56 + Math.sin(a) * 50;
      const color = i < filled ? (roi >= 1 ? 'var(--line)' : 'var(--loss)') : 'var(--line-dim)';
      html += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`;
    }
    g.innerHTML = html;
  }

  function drawChart() {
    const canvas = $('chart');
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#12051a'; ctx.fillRect(0, 0, w, h);

    // synthwave sun
    const horizon = h * 0.62;
    const r = h * 0.42;
    const grad = ctx.createLinearGradient(0, horizon - r, 0, horizon);
    grad.addColorStop(0, '#ff2bd6'); grad.addColorStop(1, '#ff8a3d');
    ctx.save();
    ctx.beginPath(); ctx.arc(w / 2, horizon, r, Math.PI, 0); ctx.closePath(); ctx.clip();
    ctx.fillStyle = grad; ctx.fillRect(w / 2 - r, horizon - r, 2 * r, r);
    ctx.fillStyle = '#12051a';
    for (let i = 0; i < 6; i += 1) { const y = horizon - r * 0.08 - i * r * 0.13; ctx.fillRect(0, y, w, 2 + i * 0.6); }
    ctx.restore();

    // perspective grid
    ctx.strokeStyle = 'rgba(255,43,214,.55)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i += 1) { const y = horizon + (h - horizon) * (i / 8) ** 1.8; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let i = -10; i <= 10; i += 1) { ctx.beginPath(); ctx.moveTo(w / 2 + i * 8, horizon); ctx.lineTo(w / 2 + i * w * 0.12, h); ctx.stroke(); }

    // equity line
    const curve = ui.state.equityCurve;
    const min = Math.min(...curve), max = Math.max(...curve);
    const span = max - min || ui.state.startSol * 0.1;
    const pad = 14;
    const pts = curve.map((v, i) => [
      pad + (curve.length === 1 ? 0 : (i / (curve.length - 1)) * (w - pad * 2)),
      h * 0.1 + (1 - (v - min) / span) * (h * 0.55),
    ]);
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(246,230,255,.35)';
    const baseY = h * 0.1 + (1 - (ui.state.startSol - min) / span) * (h * 0.55);
    ctx.beginPath(); ctx.moveTo(pad, baseY); ctx.lineTo(w - pad, baseY); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 10;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    const [lx, ly] = pts[pts.length - 1];
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(lx, ly, 5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    // time labels
    ctx.font = '700 10px "JetBrains Mono", monospace'; ctx.fillStyle = '#f6e6ff';
    ctx.fillText(hhmm(ui.startedAt), 8, h - 8);
    const now = hhmm(new Date());
    ctx.fillText(now, w - 8 - ctx.measureText(now).width, h - 8);
  }

  let radarAngle = 0;
  function drawRadar() {
    const c = $('radar'); const ctx = c.getContext('2d');
    const s = c.width, m = s / 2;
    ctx.clearRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,43,214,.45)'; ctx.lineWidth = 2;
    [0.45, 0.3].forEach((k) => { ctx.beginPath(); ctx.arc(m, m, s * k, 0, Math.PI * 2); ctx.stroke(); });
    for (let i = 0; i < 48; i += 1) {
      const a = (i / 48) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(m + Math.cos(a) * s * 0.42, m + Math.sin(a) * s * 0.42);
      ctx.lineTo(m + Math.cos(a) * s * 0.47, m + Math.sin(a) * s * 0.47); ctx.stroke();
    }
    ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 3;
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.moveTo(m + dx * s * 0.2, m + dy * s * 0.28); ctx.lineTo(m + dx * s * 0.28, m + dy * s * 0.28); ctx.lineTo(m + dx * s * 0.28, m + dy * s * 0.2); ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(255,43,214,.9)'; ctx.lineWidth = 2;
    [radarAngle, radarAngle + Math.PI * 0.8].forEach((a) => {
      ctx.beginPath(); ctx.moveTo(m, m); ctx.lineTo(m + Math.cos(a) * s * 0.48, m + Math.sin(a) * s * 0.48); ctx.stroke();
    });
    const g = ctx.createRadialGradient(m, m, 0, m, m, s * 0.17);
    g.addColorStop(0, '#fff'); g.addColorStop(0.6, '#ffd6fb'); g.addColorStop(1, 'rgba(255,43,214,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(m, m, s * 0.17, 0, Math.PI * 2); ctx.fill();
    if (ui.running && !matchMedia('(prefers-reduced-motion: reduce)').matches) radarAngle += 0.03;
    requestAnimationFrame(drawRadar);
  }

  function renderTape() {
    const items = Array.from({ length: 8 }, () => E.generateToken(ui.rng));
    const html = items.map((t) => {
      const cls = t.change1hPct >= 0 ? 'up' : 'down';
      return `<span>${t.symbol} <span class="${cls}">${t.change1hPct >= 0 ? '+' : ''}${t.change1hPct}%</span> <span style="color:var(--muted)">$${compact(t.marketCap)}</span></span>`;
    }).join('');
    $('tape').innerHTML = html + html;
  }

  // ---------- engine loop ----------
  function step() {
    const settings = readSettings();
    const token = E.generateToken(ui.rng);
    const sizeSol = Math.max(MIN_TRADE_SOL, ui.state.balanceSol * (settings.sizePct / 100));
    const res = renderToken(token, sizeSol);
    log('TRACK', token.symbol, `mint ${token.mint} · ${token.smartWallets} smart wallets`);
    $('radarState').textContent = 'locking ' + token.symbol;

    if (ui.state.balanceSol < MIN_TRADE_SOL) {
      log('HALT', '—', 'solde insuffisant, bot arrêté');
      toast('Solde épuisé. Le bot s’arrête.', 'BUSTED', false);
      setRunning(false);
      return;
    }
    if (!res.passed) {
      const failed = res.checks.filter((c) => !c.ok).map((c) => c.label).join(', ');
      log('SKIP', token.symbol, failed);
      return;
    }
    const trade = E.simulateTrade(ui.rng, token, sizeSol, { passedFilters: true });
    ui.state = E.applyTrade(ui.state, trade);
    const usdPnl = trade.pnlSol * readSettings().solUsd;
    log('BUY', token.symbol, `${sizeSol.toFixed(2)} SOL · ${trade.latencyMs}ms`);
    log(trade.pnlSol >= 0 ? 'SELL' : 'STOP', token.symbol, `${trade.multiple}x · PnL ${usd(usdPnl, true)}`);
    toast(`${token.symbol} ${trade.pnlSol >= 0 ? 'took profit' : 'stopped out'} at ${trade.pnlPct >= 0 ? '+' : ''}${trade.pnlPct}%`,
      usd(usdPnl, true), trade.pnlSol >= 0);
    $('radarPnl').textContent = usd(usdPnl, true);
    $('radarPnl').className = 'tgt ' + (trade.pnlSol >= 0 ? 'up' : 'down');
    renderStats();
  }

  function setRunning(on) {
    ui.running = on;
    clearInterval(ui.timer);
    if (on) ui.timer = setInterval(step, TICK_MS);
    $('startBtn').textContent = on ? 'Pause' : 'Start';
    $('startBtn').setAttribute('aria-pressed', String(on));
    $('live').textContent = on ? '● LIVE · SIM' : '● IDLE';
    $('live').className = 'live' + (on ? '' : ' off');
  }

  function reset() {
    setRunning(false);
    const s = readSettings();
    ui.rng = E.createRng(s.seed);
    ui.state = E.createState(s.startSol, s.solUsd);
    ui.startedAt = new Date();
    $('since').textContent = hhmm(ui.startedAt);
    $('log').innerHTML = '';
    $('radarPnl').textContent = '—';
    $('radarPnl').className = 'tgt';
    $('walletCount').textContent = String(400 + Math.floor(ui.rng() * 400));
    renderTape();
    renderToken(E.generateToken(ui.rng), s.startSol * (s.sizePct / 100));
    renderStats();
    log('INIT', '—', `capital ${s.startSol} SOL · seed ${s.seed} · mode SIM`);
    toast('Prêt. Appuie sur START pour lancer le bot.');
  }

  // ---------- commands ----------
  const COMMANDS = {
    help: () => log('HELP', '—', 'start · pause · step · reset · seed <n> · size <%>'),
    start: () => setRunning(true),
    follow: () => setRunning(true),
    pause: () => setRunning(false),
    stop: () => setRunning(false),
    step: () => step(),
    reset: () => reset(),
    seed: (arg) => { $('seed').value = arg; reset(); },
    size: (arg) => { $('sizePct').value = arg; log('SET', '—', `taille ${readSettings().sizePct}%`); },
  };

  $('cmdForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const [name, arg] = $('cmd').value.trim().toLowerCase().split(/\s+/);
    $('cmd').value = '';
    if (!name) return;
    const fn = COMMANDS[name];
    if (fn) fn(arg); else log('ERR', '—', `commande inconnue: ${name} (tape help)`);
  });
  $('startBtn').addEventListener('click', () => setRunning(!ui.running));
  $('stepBtn').addEventListener('click', step);
  $('resetBtn').addEventListener('click', reset);
  ['startSol', 'solUsd', 'seed'].forEach((id) => $(id).addEventListener('change', reset));
  window.addEventListener('resize', drawChart);
  setInterval(() => { $('clock').textContent = hhmmss(new Date()); }, 1000);

  reset();
  // open in a realistic working state: a few sample trades already copied
  const WARMUP_TRADES = 5;
  const WARMUP_MAX_TRIES = 60;
  for (let i = 0; i < WARMUP_MAX_TRIES && ui.state.trades.length < WARMUP_TRADES; i += 1) step();
  requestAnimationFrame(drawRadar);
})();
