/* XAU/USD Neon Terminal — UI wiring. */
(function () {
  'use strict';

  const E = window.XauEngine;
  const F = window.XauFeed;
  const L = window.XauLive;
  const S = window.XauStore;
  const C = window.XauCalendar;
  const M = window.XauMacro;
  const B = window.XauBacktest;
  const REF = window.XauBacktestRef;
  const REFERENCE_PRICE = 3665; // SIM seed: XAU spot checked on 2026-12-02 (gold-api.com, PAXG)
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
  const sweepsLogged = new Set();
  let store = null;
  let resetArmedUntil = 0;

  let state = {
    mode: 'SIM',
    feed: { candles: F.generateHistory(REFERENCE_PRICE, HISTORY, 11), tickCount: 0 },
    overrides: {},
    events: C.allEvents(),
    nfpInputs: {},
    payrolls: {},
    macro: { dxy: null, us10y: null, status: {} },
    lastPressure: null,
    btLive: null,
    account: F.newAccount(10000),
    storeKind: null,
    liquidity: [],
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
      return errs.length ? 'Flux live indisponible : ' + errs.join(' ') + ' Données simulées en attendant.' : 'Données simulées : le flux live se connecte via votre connecteur claude.ai TinyFish.';
    }
    const parts = ['Prix : XAU spot gold-api.com (via TinyFish, toutes les 5 min).'];
    parts.push(state.live.raw
      ? 'Bougies H1 : PAXG/USD Kraken recalées sur le spot (écart ' + (state.live.basis >= 0 ? '+' : '') + fmt(state.live.basis) + ' $).'
      : 'Bougies : en attente de Kraken, historique simulé ancré sur le spot.');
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
    const equity = state.account.equity;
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

    renderAccountControls(setup, size);
  }

  function renderAccountControls(setup, size) {
    const pos = state.account.position;
    const ord = state.account.order;
    const live = state.mode === 'LIVE';
    const btn = $('btn-paper');
    if (pos) {
      btn.disabled = true;
      btn.textContent = 'Position ' + pos.direction + ' @ ' + fmt(pos.entry) + (pos.tp1Hit ? ' · SL=BE' : '');
    } else if (ord) {
      btn.disabled = false;
      btn.textContent = 'Annuler l’ordre ' + ord.direction + ' ' + fmt(ord.zone[0]) + '–' + fmt(ord.zone[1]);
    } else {
      btn.disabled = !live || !state.storeKind || setup.status !== 'SETUP_VALIDATED' || !size;
      btn.textContent = 'Placer un ordre limite';
    }
    const storeText = { cloud: 'Compte enregistré sur votre compte Claude (tous vos appareils).', local: 'Compte enregistré sur cet appareil uniquement.', none: 'Compte non enregistré (stockage indisponible).' };
    const notes = [];
    if (!live) notes.push('Ordres papier disponibles en LIVE uniquement : les prix simulés fausseraient vos statistiques.');
    if (ord) notes.push('Ordre en attente, expire à ' + new Date(ord.expiresAt).toISOString().slice(11, 16) + ' UTC. Annulé si SL touché avant, verrou macro ou biais inversé.');
    if (live && (ord || pos)) notes.push('Vérifié à chaque prix spot (toutes les 5 min) : une mèche entre deux relevés peut être manquée.');
    notes.push(state.storeKind ? storeText[state.storeKind] : 'Chargement du compte…');
    $('acct-note').textContent = notes.join(' ');
    $('btn-export').disabled = state.account.trades.length === 0;
    $('btn-reset').textContent = Date.now() < resetArmedUntil ? 'Confirmer la remise à zéro' : 'Nouveau compte';
  }

  // Calendar events with FRED payrolls (actual/previous) and the user's NFP inputs applied.
  function eventsView() {
    return M.applyPayrolls(state.events, state.payrolls).map((e) => {
      const manual = state.nfpInputs[e.id];
      if (!manual) return e;
      const pick = (k) => (Number.isFinite(manual[k]) ? manual[k] : e[k]);
      return Object.assign({}, e, { previous: pick('previous'), consensus: pick('consensus'), actual: pick('actual') });
    });
  }

  // The NFP being prepared or just published (until the post-release window ends).
  function focusNfp(events, nowMs) {
    return events.find((e) => e.kind === 'NFP' && Date.parse(e.time) >= nowMs - E.RADAR.POST_WINDOW_MS) || null;
  }

  const CALENDAR_LIST_MAX = 6;
  const CALENDAR_LOOKBACK_MS = 24 * 3600 * 1000;

  function renderNfp(nfp) {
    const inputs = { previous: $('in-prev'), consensus: $('in-cons'), actual: $('in-act') };
    if (inputs.consensus.dataset.event !== (nfp ? nfp.id : '')) {
      const manual = (nfp && state.nfpInputs[nfp.id]) || {};
      Object.keys(inputs).forEach((k) => {
        inputs[k].dataset.event = nfp ? nfp.id : '';
        inputs[k].value = Number.isFinite(manual[k]) ? manual[k] : '';
      });
    }
    inputs.previous.placeholder = nfp && Number.isFinite(nfp.previous) ? String(nfp.previous) : 'auto';
    inputs.actual.placeholder = nfp && Number.isFinite(nfp.actual) ? String(nfp.actual) : 'auto';
    const sp = E.surprise(nfp);
    const prevTxt = nfp && Number.isFinite(nfp.previous) ? ' · Préc. ' + (nfp.previous > 0 ? '+' : '') + nfp.previous + 'K' : '';
    const actTxt = nfp && Number.isFinite(nfp.actual) ? 'Réel ' + (nfp.actual > 0 ? '+' : '') + nfp.actual + 'K' : '';
    $('radar-surprise').textContent = !nfp ? 'Aucun NFP au calendrier.' : sp
      ? 'Écart réel − consensus : ' + (sp.diff > 0 ? '+' : '') + sp.diff + 'K → lecture 1er ordre or : ' + sp.goldImpact + prevTxt
      : (actTxt ? actTxt + ' · consensus à saisir pour l’écart' : 'Consensus / réel : N/D') + prevTxt;
    $('radar-surprise').className = 'mono surprise ' + (sp ? (sp.goldImpact === 'HAUSSIER' ? 'pos' : sp.goldImpact === 'BAISSIER' ? 'neg' : '') : 'muted');
    $('nfp-note').textContent = (nfp ? nfp.name + '. ' : '') + 'Réel et précédent : FRED PAYEMS, automatiques après publication (révisables). Consensus : à saisir. Calendrier BLS/Fed vérifié le ' + C.CALENDAR_CHECKED + '.';
  }

  function renderRadar(now, radar, events) {
    const phaseLabel = { LOCK: 'NFP_LOCK', POST: 'POST-ANNONCE', PRE_ALERT: 'PRÉ-ALERTE', CLEAR: 'CLEAR' };
    $('radar-phase').textContent = phaseLabel[radar.phase];
    $('radar-phase').className = 'radar-phase mono ph-' + radar.phase.toLowerCase();
    const ev = radar.event;
    $('radar-event').textContent = ev ? ev.name + ' · ' + new Date(ev.time).toUTCString().slice(0, 22) + ' UTC' : 'Aucun événement programmé';
    $('radar-count').textContent = ev ? E.formatCountdown(radar.deltaMs) : '--';
    $('radar-advice').textContent = radarAdvice(radar);
    renderNfp(focusNfp(events, now.getTime()));

    const shown = events.filter((e) => Date.parse(e.time) >= now.getTime() - CALENDAR_LOOKBACK_MS).slice(0, CALENDAR_LIST_MAX);
    const ul = $('events');
    ul.replaceChildren.apply(ul, shown.map((e) => {
      const li = document.createElement('li');
      const d = Date.parse(e.time) - now.getTime();
      li.textContent = e.time.slice(5, 16).replace('T', ' ') + 'Z  ' + e.name + '  ' + (d > 0 ? E.formatCountdown(d) : 'publié');
      li.className = d > 0 && d < E.RADAR.PRE_ALERT_MS ? 'soon' : '';
      return li;
    }));
  }

  function quoteText(q, unit, digits) {
    const sign = (v) => (v >= 0 ? '+' : '');
    if (unit === '%') return fmt(q.price) + ' % (' + sign(q.change) + Math.round(q.change * 100) + ' pb)';
    return fmt(q.price) + ' (' + sign(q.changePct) + fmt(q.changePct, digits) + ' %)';
  }

  function renderMacroPrices(setup) {
    const ov = state.overrides;
    const { dxy, us10y } = state.macro;
    $('mk-dxy').textContent = Number.isFinite(ov.dxy) ? fmt(ov.dxy) + ' (TV)' : dxy ? quoteText(dxy, '', 2) : 'N/D';
    $('mk-10y').textContent = Number.isFinite(ov.us10y) ? fmt(ov.us10y) + ' % (TV)' : us10y ? quoteText(us10y, '%') : 'N/D';
    const reading = M.macroReading(dxy, us10y, setup.bias);
    $('mk-read').textContent = reading ? reading.pressure + (reading.vsBias ? ' · ' + reading.vsBias : '') : 'N/D';
    $('mk-read').className = reading ? (reading.pressure === 'SOUTIEN' ? 'pos' : reading.pressure === 'PRESSION' ? 'neg' : '') : '';
    const errs = Object.keys(state.macro.status).map((k) => state.macro.status[k]).filter((x) => !x.ok).map((x) => x.message);
    const age = dxy && dxy.time ? ' Dernière cotation DXY ' + ageText(Date.now() - dxy.time) + '.' : '';
    $('mk-note').textContent = (dxy || us10y
      ? 'Yahoo Finance (DX-Y.NYB, ^TNX) via TinyFish, toutes les 10 min, variation sur la séance.' + age
      : 'En attente de Yahoo Finance via TinyFish (ou collez dxy / us10y dans le payload TradingView).') +
      ' Dollar ↓ et taux ↓ soutiennent l’or ; information seulement, ne valide ni ne bloque un setup.' + (errs.length ? ' ' + errs.join(' ') : '');
    if (reading && reading.pressure !== state.lastPressure) {
      state = Object.assign({}, state, { lastPressure: reading.pressure });
      log('MACRO', M.describeMacro(dxy, us10y, reading, setup.bias));
    }
  }

  function btText(st) {
    if (!st || !st.n) return 'aucun trade';
    return st.n + ' trades · ' + (st.expectancyR >= 0 ? '+' : '') + st.expectancyR.toFixed(2) + ' R/trade · PF ' + (st.profitFactor === null ? '--' : st.profitFactor);
  }

  function renderBacktest() {
    $('bt-ref-period').textContent = REF.from.slice(0, 7) + ' → ' + REF.to.slice(0, 7);
    $('bt-ref').textContent = REF.trades + ' trades · ' + (REF.expectancyR >= 0 ? '+' : '') + REF.expectancyR.toFixed(2) + ' R/trade · PF ' + REF.profitFactor;
    $('bt-ref').className = REF.expectancyR > 0 ? 'pos' : 'neg';
    $('bt-live').textContent = state.btLive ? btText(state.btLive) : 'en attente des bougies Kraken';
    $('bt-note').textContent = 'Mêmes règles rejouées bougie par bougie (' + REF.source + ', coûts ' + REF.costPerOz + ' $/oz, calculé le ' + REF.computedOn +
      ') : réussite ' + Math.round(REF.winRate * 100) + ' %, drawdown max ' + REF.maxDrawdownR.toFixed(0) + ' R, pire série ' + REF.maxLosingStreak + ' pertes. ' +
      (REF.expectancyR > 0 ? '' : 'Aucun avantage démontré : ne tradez pas ces signaux en réel sans meilleure preuve. ') +
      '30 jours = échantillon trop court pour conclure.';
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

  // ---------- Paper account ----------

  function setAccount(account) {
    state = Object.assign({}, state, { account });
    if (store) store.save(account);
  }

  function lastPrice() {
    const c = state.feed.candles;
    return c[c.length - 1].c;
  }

  /** Orders and positions only follow real (LIVE) prices; simulated prices never touch the saved account. */
  function evaluateAccount(setup) {
    if (state.mode !== 'LIVE' || !state.storeKind) return;
    const price = lastPrice();
    const now = Date.now();
    const ctx = setup && setup.levels
      ? { status: setup.status, direction: setup.levels.direction }
      : { status: setup ? setup.status : null, direction: null };
    const o = F.evaluateOrder(state.account, price, now, ctx);
    if (o.event) {
      setAccount(o.account);
      if (o.event.type === 'FILL') log('TRADE', 'Ordre limite exécuté @ ' + fmt(o.event.price) + ' (' + state.account.position.direction + ' ' + fmt(state.account.position.lots) + ' lot).');
      else log('TRADE', 'Ordre limite annulé : ' + o.event.reason + '.');
    }
    const p = F.evaluatePosition(state.account, price, E.OZ_PER_LOT, now);
    if (p.event) {
      setAccount(p.account);
      if (p.event.type === 'TP1') log('TRADE', 'TP1 atteint, SL déplacé au point d’entrée.');
      else log('TRADE', 'Clôture ' + p.event.reason + ' @ ' + fmt(p.event.exit) + ' · P&L ' + money(p.event.pnl));
    }
  }

  // ---------- Liquidity ----------

  function renderLiquidity(price, atr) {
    const ul = $('liquidity');
    const levels = state.liquidity;
    if (levels.length === 0) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'Historique insuffisant pour calculer les niveaux.';
      ul.replaceChildren(li);
      return;
    }
    const sorted = levels.slice().sort((a, b) => b.price - a.price);
    ul.replaceChildren.apply(ul, sorted.map((l) => {
      const li = document.createElement('li');
      const d = l.price - price;
      const inAtr = Number.isFinite(atr) && atr > 0 ? ' · ' + fmt(Math.abs(d) / atr, 1) + ' ATR' : '';
      li.className = d >= 0 ? 'above' : 'below';
      const name = document.createElement('span');
      name.textContent = l.id + (l.partial ? '*' : '');
      const val = document.createElement('span');
      val.textContent = fmt(l.price) + '  ' + (d >= 0 ? '+' : '') + fmt(d) + inAtr;
      li.title = l.label;
      li.append(name, val);
      return li;
    }));
  }

  function logSweeps() {
    const closed = state.feed.candles.slice(0, -1); // completed candles only
    E.detectSweeps(closed, state.liquidity, 2).forEach((sw) => {
      const key = sw.id + ':' + sw.t;
      if (sweepsLogged.has(key)) return;
      sweepsLogged.add(key);
      log('LIQUIDITY', (state.mode === 'LIVE' ? '' : '[SIM] ') + 'Prise de liquidité ' + sw.side + ' sur ' + sw.id + ' (' + fmt(sw.price) + ') puis clôture en retour → lecture ' + sw.reading + '.');
    });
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
    if (!hadRaw) log('LIVE', raw.length + ' bougies H1 PAXG/USD reçues (Kraken).');
    // The forming candle is excluded: the backtest replays closed candles only.
    const bt = B.runBacktest(raw.slice(0, -1), { events: state.events });
    state = Object.assign({}, state, { btLive: bt.stats });
    const gaps = E.countGaps(raw, E.DATA_QUALITY.WINDOW_MS);
    if (gaps.missing > E.DATA_QUALITY.MAX_MISSING && gaps.missing !== state.live.gapWarned) {
      log('ALERT', 'Historique Kraken incomplet : ' + gaps.missing + ' bougies H1 manquantes sur 72 h. EMA/ATR et niveaux de liquidité moins fiables.');
      state = Object.assign({}, state, { live: Object.assign({}, state.live, { gapWarned: gaps.missing }) });
    }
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
    }
    if (state.ticks % SCAN_EVERY_TICKS === 0) {
      const m = state.market;
      if (m) log('SCAN', 'Prix ' + fmt(m.price) + ' · RSI ' + fmt(m.rsi, 1) + ' · ATR ' + fmt(m.atr) + ' · ' + E.sessionLabel(now));
    }
  }

  function render() {
    const now = new Date();
    const events = eventsView();
    const radar = E.radarStatus(now, events);
    const sessions = E.isWeekendClosed(now) ? [] : E.activeSessions(now);
    const market = computeMarket();
    const setup = E.buildSetup(market, radar, sessions);
    const liquidity = E.liquidityLevels(state.feed.candles, now.getTime());
    state = Object.assign({}, state, { market, setup, liquidity });

    handleTransitions(setup, radar);
    evaluateAccount(setup);
    logSweeps();
    renderLiquidity(market.price, market.atr);
    renderTop(now, radar);
    renderPrice(market);
    renderSetup(setup, market, sessions, radar);
    renderRisk(setup, radar);
    renderRadar(now, radar, events);
    renderMacroPrices(setup);
    renderBacktest();

    const closes = state.feed.candles.map((c) => c.c);
    chart.update({ candles: state.feed.candles, ema20: E.ema(closes, 20), ema50: E.ema(closes, 50), setup, liquidity, order: state.account.order, position: state.account.position });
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
    if (state.account.order) {
      setAccount(F.cancelOrder(state.account, 'MANUEL').account);
      log('TRADE', 'Ordre limite annulé manuellement.');
      render();
      return;
    }
    const setup = state.setup;
    if (state.mode !== 'LIVE' || !setup || setup.status !== 'SETUP_VALIDATED' || state.account.position) return;
    const lv = setup.levels;
    const riskPct = Math.min(MAX_RISK_PCT, Number($('in-risk').value));
    const worstEntry = lv.direction === 'LONG' ? lv.entryZone[1] : lv.entryZone[0];
    const size = E.positionSize(state.account.equity, riskPct, worstEntry, lv.stopLoss);
    if (!size) return;
    setAccount(F.placeOrder(state.account, lv, size.lots, Date.now()));
    log('TRADE', 'Ordre limite ' + lv.direction + ' ' + fmt(size.lots) + ' lot · zone ' + fmt(lv.entryZone[0]) + '–' + fmt(lv.entryZone[1]) + ' · SL ' + fmt(lv.stopLoss) + ' · TP2 ' + fmt(lv.tp2) + '.');
    render();
  });

  $('btn-export').addEventListener('click', async () => {
    const day = new Date().toISOString().slice(0, 10);
    const res = await S.exportCsv('xau-trades-papier-' + day + '.csv', F.tradesToCsv(state.account.trades));
    if (res.ok) log('SCAN', 'Journal exporté (' + state.account.trades.length + ' trades).');
    else if (res.code === 'declined') log('SCAN', 'Export annulé.');
    else if (res.code === 'host_unavailable') log('ALERT', 'Cette app ne peut pas enregistrer de fichier : ouvrez la page dans un navigateur.');
    else log('ALERT', 'Export indisponible dans cette vue.');
  });

  $('btn-reset').addEventListener('click', () => {
    if (Date.now() >= resetArmedUntil) {
      resetArmedUntil = Date.now() + 5000;
      render();
      return;
    }
    resetArmedUntil = 0;
    const eq = Number($('in-equity').value);
    const start = Number.isFinite(eq) && eq >= 100 ? eq : 10000;
    setAccount(F.newAccount(start));
    log('SCAN', 'Nouveau compte papier : ' + money(start) + '.');
    render();
  });

  ['in-prev', 'in-cons', 'in-act'].forEach((id) => {
    $(id).addEventListener('input', () => {
      const id_ = $('in-cons').dataset.event;
      if (!id_) return;
      const num = (v) => (v === '' ? null : Number(v));
      const nfpInputs = Object.assign({}, state.nfpInputs);
      nfpInputs[id_] = { previous: num($('in-prev').value), consensus: num($('in-cons').value), actual: num($('in-act').value) };
      state = Object.assign({}, state, { nfpInputs });
      render();
    });
  });

  $('in-risk').addEventListener('input', render);

  // ---------- Boot ----------

  log('SCAN', 'Terminal XAU/USD initialisé · SIM en attendant le flux live (référence ' + REFERENCE_PRICE + ').');
  render();
  S.open(() => log('ALERT', 'Sauvegarde du compte impossible pour le moment.')).then(async (opened) => {
    const saved = F.restoreAccount(await opened.load());
    store = opened;
    state = Object.assign({}, state, { storeKind: opened.kind, account: saved || state.account });
    if (saved) log('SCAN', 'Compte papier restauré : ' + money(saved.equity) + ', ' + saved.trades.length + ' trades' + (saved.order ? ', 1 ordre en attente' : '') + (saved.position ? ', 1 position ouverte' : '') + '.');
    render();
  });
  L.connect({ onSpot, onCandles, onStatus: onLiveStatus }).then((ok) => {
    if (!ok) log('ALERT', 'Connecteurs claude.ai indisponibles dans cette vue : mode SIM. Ouvrez la page sur claude.ai pour le flux live.');
    else log('SCAN', 'Connexion aux sources live (TinyFish → gold-api.com et Kraken PAXG/USD H1)…');
  });
  M.connect({
    onQuote(key, quote) {
      const macro = Object.assign({}, state.macro);
      macro[key] = quote;
      state = Object.assign({}, state, { macro });
    },
    onPayrolls(changes) {
      const first = Object.keys(state.payrolls).length === 0;
      state = Object.assign({}, state, { payrolls: changes });
      const months = Object.keys(changes).sort();
      const last = months[months.length - 1];
      if (first && last) log('MACRO', 'Emplois US (FRED PAYEMS) : ' + last + ' ' + (changes[last] > 0 ? '+' : '') + changes[last] + 'K.');
    },
    onStatus(st) {
      const status = Object.assign({}, state.macro.status);
      status[st.source] = st;
      state = Object.assign({}, state, { macro: Object.assign({}, state.macro, { status }) });
    },
  });
  window.XauCandidateUI.start({
    log,
    spot: () => state.live.spot,
    eventTimes: state.events.map((e) => Date.parse(e.time)),
    store: S,
  });
  setInterval(() => { step(new Date()); render(); }, TICK_MS);
})();
