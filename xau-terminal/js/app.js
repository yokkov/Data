/* XAU/USD Neon Terminal — UI wiring. */
(function () {
  'use strict';

  const E = window.XauEngine;
  const F = window.XauFeed;
  const L = window.XauLive;
  const REFERENCE_PRICE = 3665; // SIM seed: XAU spot checked on 2026-12-02 (gold-api.com, Gemini PAXG)
  const HISTORY = 220;
  const TICK_MS = 1500;
  const SCAN_EVERY_TICKS = 20;
  const LOG_MAX = 200;
  const MAX_RISK_PCT = 2;

  const $ = (id) => document.getElementById(id);
  const fmt = (v, d) => (Number.isFinite(v) ? v.toFixed(d === undefined ? 2 : d) : '--');
  const money = (v) => (Number.isFinite(v) ? (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : '--');

  const rand = F.rng(Date.now() % 100000);
  const chart = new window.NeonChart($('chart'));

  let state = {
    mode: 'SIM',
    feed: { candles: F.generateHistory(REFERENCE_PRICE, HISTORY, 11), tickCount: 0 },
    overrides: {},
    events: E.DEFAULT_EVENTS.map((e) => Object.assign({}, e)),
    account: F.newAccount(10000),
    live: { spot: null, updatedAt: null, basis: null, raw: null, status: { spot: null, candles: null } },
    lastStatus: null,
    lastPhase: null,
    ticks: 0,
    setup: null,
    market: null,
  };

  // ---------- Log ----------

  function log(tag, message) {
    const li = document.createElement('li');
    const time = document.createElement('span');
    time.className = 'log-time';
    time.textContent = new Date().toISOString().slice(11, 19);
    const t = document.createElement('span');
    t.className = 'tag tag-' + tag.toLowerCase();
    t.textContent = tag;
    const msg = document.createElement('span');
    msg.textContent = message;
    li.append(time, t, msg);
    const list = $('log');
    list.prepend(li);
    while (list.children.length > LOG_MAX) list.lastChild.remove();
    $('log-count').textContent = list.children.length + ' entrées';
  }

  // ---------- Compute ----------

  function computeMarket() {
    const base = E.snapshotFromCandles(state.feed.candles);
    // Overrides from TradingView apply to indicators; price always tracks the anchored feed.
    const ov = Object.assign({}, state.overrides);
    delete ov.price;
    return Object.assign({}, base, ov);
  }

  function radarAdvice(radar) {
    switch (radar.phase) {
      case 'LOCK': return 'NO-TRADE · VOLATILITÉ EXTRÊME. Mèches rapides et spread élargi attendus. Ne pas trader le spike initial.';
      case 'POST': return 'Post-annonce : attendre la clôture d’une bougie M5/M15 et un retest avant toute entrée.';
      case 'PRE_ALERT': return 'Annonce dans moins de 24 h : réduire la taille, éviter de porter une position à travers la publication.';
      default: return 'Pas d’annonce majeure imminente. Conditions normales, discipline standard.';
    }
  }

  // ---------- Render ----------

  function ageText(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 90) return 'il y a ' + s + ' s';
    if (s < 5400) return 'il y a ' + Math.round(s / 60) + ' min';
    return 'il y a ' + Math.round(s / 3600) + ' h';
  }

  function liveNote() {
    const st = state.live.status;
    const errs = [st.spot, st.candles].filter((x) => x && !x.ok).map((x) => x.message);
    if (state.mode !== 'LIVE') {
      return errs.length ? 'Flux live indisponible : ' + errs.join(' ') + ' Données simulées en attendant.' : 'Données simulées : le flux live se connecte via vos connecteurs claude.ai (TinyFish, Gemini).';
    }
    const parts = ['Prix : XAU spot gold-api.com (via TinyFish, toutes les 5 min).'];
    parts.push(state.live.raw
      ? 'Bougies H1 : PAXG/USD Gemini recalées sur le spot (écart ' + (state.live.basis >= 0 ? '+' : '') + fmt(state.live.basis) + ' $).'
      : 'Bougies : en attente de Gemini, historique simulé ancré sur le spot.');
    if (Object.keys(state.overrides).length) parts.push('EMA/RSI/ATR = valeurs TradingView collées (figées).');
    return parts.concat(errs).join(' ');
  }

  function renderTop(now, radar) {
    $('clock').textContent = now.toISOString().slice(11, 19);
    $('session').textContent = E.sessionLabel(now);
    const pill = $('radar-pill');
    const labels = { LOCK: 'NFP_LOCK · NO-TRADE', POST: 'POST-NFP · PRUDENCE', PRE_ALERT: 'NFP RADAR · ' + E.formatCountdown(radar.deltaMs), CLEAR: 'NFP RADAR · CLEAR' };
    pill.textContent = labels[radar.phase];
    pill.className = 'pill ' + (radar.phase === 'LOCK' ? 'pill-alert blink' : radar.phase === 'CLEAR' ? 'pill-ok' : 'pill-warn');

    const s = F.accountStats(state.account);
    $('st-equity').textContent = money(s.equity);
    $('st-pnl').textContent = money(s.pnl);
    $('st-pnl').className = 'v mono ' + (s.pnl > 0 ? 'pos' : s.pnl < 0 ? 'neg' : '');
    $('st-wr').textContent = s.winRate === null ? '--' : Math.round(s.winRate * 100) + '% (' + s.trades + ')';
    $('st-dd').textContent = (s.maxDD * 100).toFixed(2) + '%';

    const fs = $('feed-status');
    const tv = Object.keys(state.overrides).length > 0 ? ' + TV' : '';
    if (state.mode === 'LIVE') {
      const age = state.live.updatedAt ? now.getTime() - state.live.updatedAt : null;
      const stale = age !== null && age > L.STALE_SPOT_MS;
      fs.textContent = (stale ? '● DERNIER PRIX' : '● LIVE') + ' · XAU spot' + (age !== null ? ' · ' + ageText(age) : '') + tv;
      fs.className = 'pill ' + (stale ? 'pill-warn' : 'pill-ok');
    } else {
      fs.textContent = '● SIM' + tv;
      fs.className = 'pill pill-warn';
    }
  }

  function renderPrice(m) {
    const c = state.feed.candles;
    const prev = c[c.length - 2].c;
    const chg = m.price - prev;
    $('price').textContent = fmt(m.price);
    const tf = state.mode === 'LIVE' && state.live.raw ? 'H1' : 'M15';
    $('chart-title').textContent = 'XAU/USD · ' + tf + ' · STRUCTURE';
    $('price-chg').textContent = (chg >= 0 ? '+' : '') + fmt(chg) + ' (' + tf + ')';
    $('price-chg').className = 'mono ' + (chg >= 0 ? 'pos' : 'neg');
    $('data-note').textContent = liveNote();
    $('lg-ema20').textContent = fmt(m.ema20);
    $('lg-ema50').textContent = fmt(m.ema50);
    $('lg-rsi').textContent = fmt(m.rsi, 1);
    $('lg-atr').textContent = fmt(m.atr);
  }

  function renderSetup(setup, m, sessions, radar) {
    const st = $('setup-status');
    const statusText = {
      SETUP_VALIDATED: 'SETUP_VALIDATED · ' + setup.bias,
      WAIT: 'ATTENTE · biais ' + setup.bias,
      NO_TRADE: 'NO-TRADE · VOLATILITÉ EXTRÊME',
      INSUFFICIENT_DATA: 'DONNÉES INSUFFISANTES',
    };
    st.textContent = statusText[setup.status];
    st.className = 'status mono st-' + setup.status.toLowerCase();

    const trend = setup.bias === 'HAUSSIER' ? 'Prix > EMA20 > EMA50' : setup.bias === 'BAISSIER' ? 'Prix < EMA20 < EMA50' : 'EMA non alignées, structure en range';
    const evt = radar.event ? radar.event.name + ' ' + E.formatCountdown(radar.deltaMs) : 'aucun';
    $('setup-context').textContent = trend + ' · RSI ' + fmt(m.rsi, 1) + ' · Session ' + (sessions.map((s) => s.label).join('+') || 'hors session') + ' · Macro : ' + evt + '.';

    const lv = setup.levels;
    $('lv-zone').textContent = lv ? lv.direction + ' ' + fmt(lv.entryZone[0]) + ' – ' + fmt(lv.entryZone[1]) : '--';
    $('lv-sl').textContent = lv ? fmt(lv.stopLoss) + ' (' + fmt(lv.riskPerOz) + ' $/oz)' : '--';
    $('lv-tp1').textContent = lv ? fmt(lv.tp1) + ' · ' + lv.rrTp1 + 'R' : '--';
    $('lv-tp2').textContent = lv ? fmt(lv.tp2) + ' · ' + lv.rrTp2 + 'R' : '--';

    const cl = $('checklist');
    cl.replaceChildren.apply(cl, setup.checklist.map((c) => {
      const li = document.createElement('li');
      li.className = c.ok ? 'ok' : 'ko';
      li.textContent = (c.ok ? '✔ ' : '✖ ') + c.label;
      return li;
    }));
  }

  function renderRisk(setup, radar) {
    const equity = Number($('in-equity').value);
    const riskPct = Math.min(MAX_RISK_PCT, Number($('in-risk').value));
    const lv = setup.levels;
    const size = lv ? E.positionSize(equity, riskPct, lv.entry, lv.stopLoss) : null;
    $('rk-amount').textContent = size ? money(size.riskAmount) + ' (' + riskPct + '%)' : '--';
    $('rk-lots').textContent = size ? fmt(size.lots) + ' lot (100 oz/lot)' : '--';
    $('rk-rr').textContent = lv ? '1:' + lv.rrTp1 + ' / 1:' + lv.rrTp2 : '--';
    const notes = ['Risque plafonné à ' + MAX_RISK_PCT + '% par trade.', 'SL au break-even après TP1.'];
    if (radar.phase === 'PRE_ALERT') notes.push('Annonce < 24 h : envisager ½ taille.');
    if (radar.phase === 'LOCK' || radar.phase === 'POST') notes.push('Spread élargi : vérifier l’exécution réelle chez le courtier.');
    $('rk-note').textContent = notes.join(' ');

    const pos = state.account.position;
    const btn = $('btn-paper');
    btn.disabled = !!pos || setup.status !== 'SETUP_VALIDATED' || !size;
    btn.textContent = pos ? 'Position ' + pos.direction + ' ouverte @ ' + fmt(pos.entry) + (pos.tp1Hit ? ' · SL=BE' : '') : 'Ouvrir un trade papier';
  }

  function renderRadar(now, radar) {
    const phaseLabel = { LOCK: 'NFP_LOCK', POST: 'POST-ANNONCE', PRE_ALERT: 'PRÉ-ALERTE', CLEAR: 'CLEAR' };
    $('radar-phase').textContent = phaseLabel[radar.phase];
    $('radar-phase').className = 'radar-phase mono ph-' + radar.phase.toLowerCase();
    const ev = radar.event;
    $('radar-event').textContent = ev ? ev.name + ' · ' + new Date(ev.time).toUTCString().slice(0, 22) + ' UTC' : 'Aucun événement programmé';
    $('radar-count').textContent = ev ? E.formatCountdown(radar.deltaMs) : '--';
    $('radar-advice').textContent = radarAdvice(radar);

    const nfp = state.events.find((e) => e.id.startsWith('NFP'));
    const sp = E.surprise(nfp);
    const prevTxt = Number.isFinite(nfp.previous) ? ' · Préc. ' + nfp.previous + 'K' : '';
    $('radar-surprise').textContent = sp
      ? 'Écart réel − consensus : ' + (sp.diff > 0 ? '+' : '') + sp.diff + 'K → lecture 1er ordre or : ' + sp.goldImpact + prevTxt
      : 'Consensus / réel : N/D (saisir quand disponible)' + prevTxt;
    $('radar-surprise').className = 'mono surprise ' + (sp ? (sp.goldImpact === 'HAUSSIER' ? 'pos' : sp.goldImpact === 'BAISSIER' ? 'neg' : '') : 'muted');

    const ul = $('events');
    ul.replaceChildren.apply(ul, state.events.map((e) => {
      const li = document.createElement('li');
      const d = Date.parse(e.time) - now.getTime();
      li.textContent = e.time.slice(5, 16).replace('T', ' ') + 'Z  ' + e.name + '  ' + (d > 0 ? E.formatCountdown(d) : 'publié');
      li.className = d > 0 && d < E.RADAR.PRE_ALERT_MS ? 'soon' : '';
      return li;
    }));
  }

  function renderMacroPrices() {
    $('mk-dxy').textContent = Number.isFinite(state.overrides.dxy) ? fmt(state.overrides.dxy) : 'N/D';
    $('mk-10y').textContent = Number.isFinite(state.overrides.us10y) ? fmt(state.overrides.us10y) + '%' : 'N/D';
  }

  // ---------- Events / transitions ----------

  function handleTransitions(setup, radar) {
    if (radar.phase !== state.lastPhase) {
      if (radar.phase === 'LOCK') log('NFP_LOCK', radar.event.name + ' : verrou NO-TRADE activé (' + E.formatCountdown(radar.deltaMs) + ').');
      else if (radar.phase === 'POST') log('ALERT', 'Fenêtre post-annonce : attendre clôture M5/M15.');
      else if (radar.phase === 'PRE_ALERT') log('ALERT', radar.event.name + ' dans ' + E.formatCountdown(radar.deltaMs) + '.');
      state.lastPhase = radar.phase;
    }
    if (setup.status !== state.lastStatus) {
      if (setup.status === 'SETUP_VALIDATED') {
        const lv = setup.levels;
        log('SETUP_VALIDATED', (state.mode === 'LIVE' ? '' : '[SIM] ') + lv.direction + ' zone ' + fmt(lv.entryZone[0]) + '–' + fmt(lv.entryZone[1]) + ' SL ' + fmt(lv.stopLoss) + ' TP1 ' + fmt(lv.tp1) + ' TP2 ' + fmt(lv.tp2));
      } else if (state.lastStatus === 'SETUP_VALIDATED') {
        log('SCAN', 'Setup invalidé → ' + setup.status + '.');
      }
      state.lastStatus = setup.status;
    }
  }

  function evaluateOpenPosition() {
    const c = state.feed.candles;
    const res = F.evaluatePosition(state.account, c[c.length - 1].c, E.OZ_PER_LOT);
    if (!res.event) return;
    state = Object.assign({}, state, { account: res.account });
    if (res.event.type === 'TP1') log('TRADE', 'TP1 atteint, SL déplacé au point d’entrée.');
    else log('TRADE', 'Clôture ' + res.event.reason + ' @ ' + fmt(res.event.exit) + ' · P&L ' + money(res.event.pnl));
  }

  // ---------- Live connectors ----------

  function rebuildLiveFeed(live) {
    if (!Number.isFinite(live.spot)) return null;
    if (live.raw) {
      const aligned = L.alignToSpot(live.raw, live.spot);
      return { feed: { candles: aligned.candles, tickCount: 0 }, basis: aligned.basis };
    }
    const c = state.feed.candles;
    return { feed: { candles: F.shiftCandles(c, live.spot - c[c.length - 1].c), tickCount: 0 }, basis: null };
  }

  function onSpot(spot) {
    const first = state.mode !== 'LIVE';
    const prevSpot = state.live.spot;
    let live = Object.assign({}, state.live, { spot: spot.price, updatedAt: spot.updatedAt || spot.storedAt || Date.now() });
    let feed = state.feed;
    if (first) {
      const built = rebuildLiveFeed(live);
      feed = built.feed;
      live = Object.assign({}, live, { basis: built.basis });
    } else {
      feed = { candles: L.applySpot(state.feed.candles, spot.price), tickCount: 0 };
    }
    state = Object.assign({}, state, { mode: 'LIVE', live, feed });
    if (first) log('LIVE', 'Flux XAU spot connecté : ' + fmt(spot.price) + ' (gold-api.com via TinyFish).');
    else if (prevSpot !== spot.price) log('LIVE', 'XAU spot ' + fmt(spot.price) + ' (' + (spot.price - prevSpot >= 0 ? '+' : '') + fmt(spot.price - prevSpot) + ').');
    evaluateOpenPosition();
    render();
  }

  function onCandles(raw) {
    const hadRaw = !!state.live.raw;
    let live = Object.assign({}, state.live, { raw });
    let feed = state.feed;
    const built = rebuildLiveFeed(live);
    if (built) {
      feed = built.feed;
      live = Object.assign({}, live, { basis: built.basis });
    }
    state = Object.assign({}, state, { live, feed });
    if (!hadRaw) log('LIVE', raw.length + ' bougies H1 PAXG/USD reçues (Gemini).');
    render();
  }

  function onLiveStatus(st) {
    const prev = state.live.status[st.source];
    const status = Object.assign({}, state.live.status);
    status[st.source] = st;
    let patch = { live: Object.assign({}, state.live, { status }) };
    if (st.denied && st.source === 'spot' && state.mode === 'LIVE') {
      patch = Object.assign(patch, { mode: 'SIM' });
      log('ALERT', 'Flux live retiré : ' + st.message);
    } else if (!st.ok && (!prev || prev.ok || prev.message !== st.message)) {
      log('ALERT', st.message);
    }
    state = Object.assign({}, state, patch);
    render();
  }

  function step(now) {
    const radar = E.radarStatus(now, state.events);
    state = Object.assign({}, state, { ticks: state.ticks + 1 });
    if (state.mode !== 'LIVE') {
      const vol = radar.phase === 'LOCK' ? F.NFP_VOL_MULT : 1;
      const next = F.tick(state.feed, vol, rand);
      state = Object.assign({}, state, { feed: { candles: next.candles, tickCount: next.tickCount } });
      evaluateOpenPosition();
    }
    if (state.ticks % SCAN_EVERY_TICKS === 0) {
      const m = state.market;
      if (m) log('SCAN', 'Prix ' + fmt(m.price) + ' · RSI ' + fmt(m.rsi, 1) + ' · ATR ' + fmt(m.atr) + ' · ' + E.sessionLabel(now));
    }
  }

  function render() {
    const now = new Date();
    const radar = E.radarStatus(now, state.events);
    const sessions = E.isWeekendClosed(now) ? [] : E.activeSessions(now);
    const market = computeMarket();
    const setup = E.buildSetup(market, radar, sessions);
    state = Object.assign({}, state, { market, setup });

    handleTransitions(setup, radar);
    renderTop(now, radar);
    renderPrice(market);
    renderSetup(setup, market, sessions, radar);
    renderRisk(setup, radar);
    renderRadar(now, radar);
    renderMacroPrices();

    const closes = state.feed.candles.map((c) => c.c);
    chart.update({ candles: state.feed.candles, ema20: E.ema(closes, 20), ema50: E.ema(closes, 50), setup });
  }

  // ---------- Inputs ----------

  $('btn-tv').addEventListener('click', () => {
    const res = E.parseTradingViewPayload($('tv-input').value);
    if (!res.ok) { log('ALERT', 'Payload rejeté : ' + res.error); return; }
    let feed = state.feed;
    if (Number.isFinite(res.data.price) && state.mode !== 'LIVE') {
      const last = feed.candles[feed.candles.length - 1].c;
      feed = { candles: F.shiftCandles(feed.candles, res.data.price - last), tickCount: feed.tickCount };
    }
    state = Object.assign({}, state, { feed, overrides: res.data });
    log('TV_UPDATE', 'Payload accepté : ' + Object.keys(res.data).map((k) => k + '=' + res.data[k]).join(' '));
    render();
  });

  $('btn-sim').addEventListener('click', () => {
    state = Object.assign({}, state, { overrides: {} });
    log('SCAN', 'Valeurs TradingView effacées : indicateurs recalculés sur les bougies du graphique.');
    render();
  });

  $('btn-paper').addEventListener('click', () => {
    const setup = state.setup;
    if (!setup || setup.status !== 'SETUP_VALIDATED') return;
    const riskPct = Math.min(MAX_RISK_PCT, Number($('in-risk').value));
    const price = state.feed.candles[state.feed.candles.length - 1].c;
    const size = E.positionSize(state.account.equity, riskPct, price, setup.levels.stopLoss);
    if (!size) return;
    state = Object.assign({}, state, { account: F.openPosition(state.account, setup.levels, price, size.lots) });
    log('TRADE', 'Ouverture papier ' + setup.levels.direction + ' ' + fmt(size.lots) + ' lot @ ' + fmt(price));
    render();
  });

  ['in-prev', 'in-cons', 'in-act'].forEach((id) => {
    $(id).addEventListener('input', () => {
      const num = (v) => (v === '' ? null : Number(v));
      const events = state.events.map((e) => (e.id.startsWith('NFP')
        ? Object.assign({}, e, { previous: num($('in-prev').value), consensus: num($('in-cons').value), actual: num($('in-act').value) })
        : e));
      state = Object.assign({}, state, { events });
      render();
    });
  });

  $('in-equity').addEventListener('change', () => {
    const eq = Number($('in-equity').value);
    if (Number.isFinite(eq) && eq > 0 && !state.account.position) {
      state = Object.assign({}, state, { account: F.newAccount(eq) });
      log('SCAN', 'Compte papier réinitialisé à ' + money(eq) + '.');
    }
    render();
  });
  $('in-risk').addEventListener('input', render);

  // ---------- Boot ----------

  log('SCAN', 'Terminal XAU/USD initialisé · SIM en attendant le flux live (référence ' + REFERENCE_PRICE + ').');
  render();
  L.connect({ onSpot, onCandles, onStatus: onLiveStatus }).then((ok) => {
    if (!ok) log('ALERT', 'Connecteurs claude.ai indisponibles dans cette vue : mode SIM. Ouvrez la page sur claude.ai pour le flux live.');
    else log('SCAN', 'Connexion aux sources live (TinyFish → gold-api.com, Gemini → PAXG/USD H1)…');
  });
  setInterval(() => { step(new Date()); render(); }, TICK_MS);
})();
