// Point d'entrée : orchestre le flux (simulation ou données utilisateur), le moteur et l'interface.
import { analyze } from './engine.js';
import { generateCandles, simulateTick, createRng } from './sim.js';
import { runBacktest } from './backtest.js';
import { computeMetrics } from './metrics.js';
import { defaultCalendar, nextEvent, createEvent, upsertEvent, surpriseImpact, EVENT_TYPES } from './macro.js';
import { positionSize } from './risk.js';
import { parseInput } from './parser.js';
import { buildReport } from './report.js';
import { createChart } from './chart.js';
import { createTape } from './tape.js';
import { loadPrefs, savePrefs } from './storage.js';
import { mountTradingView } from './tradingview.js';
import * as ui from './ui.js';

const ANALYSIS_WINDOW = 300;
const SIM_HISTORY = 1500;
const MIN_USER_CANDLES = 30;
const LOOP_MS = 1000;

const $ = (id) => document.getElementById(id);
const tape = createTape($('console'));
const chart = createChart($('chart'));
const prefs = { equity: 10000, riskPct: 1, dxy: '', us10y: '', base: 2650, seed: 42, manualEvents: [], ...loadPrefs() };

let state = {
  mode: 'SIM',
  candles: [],
  events: [],
  htfOverride: null,
  trades: [],
  analysis: null,
  memory: { candleT: null, sweepKey: null, mssKey: null, status: null, locked: false, chaseKey: null },
};
const rng = createRng(Date.now() & 0xffff);

const setState = (patch) => { state = { ...state, ...patch }; };
const persist = () => savePrefs(prefs);
const fmt = (v) => (Number.isFinite(v) ? v.toFixed(2) : '—');

function refreshBacktest() {
  const trades = runBacktest(state.candles, { equity: prefs.equity, riskPct: prefs.riskPct, events: state.events });
  setState({ trades });
  const label = state.mode === 'SIM' ? 'BACKTEST SIM' : 'BACKTEST DONNÉES';
  ui.renderMetrics(computeMetrics(trades, prefs.equity, Date.now()), label);
}

function loadSimulation() {
  const candles = generateCandles({ count: SIM_HISTORY, endTime: Date.now(), base: prefs.base, seed: prefs.seed });
  setState({ mode: 'SIM', candles, htfOverride: null, memory: { ...state.memory, candleT: null } });
  refreshBacktest();
  tape.info('FEED', `Mode SIMULATION — ${SIM_HISTORY} bougies M15 synthétiques (prix fictifs, réf. ${prefs.base}). Aucun flux tick-by-tick connecté.`);
}

function logTransitions(a) {
  const mem = { ...state.memory };
  const last = state.candles[state.candles.length - 1];
  if (mem.candleT !== null && last.t !== mem.candleT) {
    const prev = state.candles[state.candles.length - 2];
    tape.scan(`XAU/USD M15 — clôture ${fmt(prev.c)} | ${a.session.label} | ATR ${fmt(a.atr)}`);
  }
  mem.candleT = last.t;
  if (a.lock.locked !== mem.locked) {
    if (a.lock.locked) tape.alert('ALERT NFP_LOCK', `${a.lock.event.label} — exécution suspendue (−30 / +15 min)`);
    else tape.info('UNLOCK', 'Fenêtre macro levée — attendre clôture M15 et nouveau FVG directionnel');
    mem.locked = a.lock.locked;
  }
  if (!a.ready) return setState({ memory: mem });
  const sweepKey = a.sweep ? `${a.sweep.side}-${a.sweep.pool.label}-${fmt(a.sweep.pool.price)}` : null;
  if (sweepKey && sweepKey !== mem.sweepKey) tape.scan(`XAU/USD M15 — ${a.sweep.pool.label} ${a.sweep.side} swept @ ${fmt(a.sweep.pool.price)}`);
  const mssKey = a.mss ? `${sweepKey}-${a.mss.type}` : null;
  if (mssKey && mssKey !== mem.mssKey) tape.info('STRUCTURE', `${a.mss.type} ${a.sweep.direction === 'SHORT' ? 'baissier' : 'haussier'} @ ${fmt(a.mss.level)}`);
  if (a.status === 'VALIDATED' && mem.status !== 'VALIDATED') {
    const kind = a.sweep.direction === 'SHORT' ? 'Bearish' : 'Bullish';
    tape.setup(`${kind} MSS + ${a.fvg ? 'FVG' : 'OB'} détecté, entrée ${fmt(a.plan.entry)}, SL ${fmt(a.plan.stop)}, R:R 1:${a.plan.rr2.toFixed(1)}`);
  }
  const chaseKey = a.priceState === 'NO_CHASE' ? sweepKey : null;
  if (chaseKey && chaseKey !== mem.chaseKey) tape.info('NO CHASE', 'Prix hors zone d\'entrée — attente du retracement dans le POI');
  setState({ memory: { ...mem, sweepKey, mssKey, status: a.status, chaseKey } });
  return undefined;
}

function updateRisk(plan) {
  const auto = $('r-auto').checked;
  if (auto && plan) {
    $('r-entry').value = plan.entry.toFixed(2);
    $('r-stop').value = plan.stop.toFixed(2);
  }
  const input = {
    equity: Number($('r-equity').value), riskPct: Number($('r-risk').value),
    entry: Number($('r-entry').value), stop: Number($('r-stop').value),
  };
  if (!$('r-entry').value || !$('r-stop').value) return ui.renderRisk(null, null, plan ? '' : 'Aucun setup actif : saisissez entrée et stop.');
  try {
    return ui.renderRisk(positionSize(input), auto ? plan : null, null);
  } catch (err) {
    return ui.renderRisk(null, null, err.message);
  }
}

function update() {
  const now = Date.now();
  if (state.mode === 'SIM') setState({ candles: simulateTick(state.candles, now, rng) });
  const window = state.candles.slice(-ANALYSIS_WINDOW);
  const a = analyze(window, { now, events: state.events, htfOverride: state.htfOverride, dxy: prefs.dxy || null, us10y: prefs.us10y || null });
  const next = nextEvent(now, state.events);
  setState({ analysis: a });
  chart.render(window, a);
  ui.renderStatusBar({ now, session: a.session, modeLabel: state.mode === 'SIM' ? 'SIMULATION' : 'DONNÉES UTILISATEUR', isUserData: state.mode === 'USER' });
  ui.renderSetup(a);
  ui.renderChecklist(a);
  ui.renderMacro({ now, lock: a.lock, next, events: state.events, intermarket: a.intermarket ?? { verdict: 'N/A' } });
  ui.renderReport(buildReport(a, { next, now, mode: state.mode === 'SIM' ? 'SIMULATION (prix fictifs)' : 'DONNÉES UTILISATEUR' }), now);
  updateRisk(a.ready ? a.plan : null);
  logTransitions(a);
}

function describeIndicators(d) {
  const parts = [];
  if (Number.isFinite(d.price)) parts.push(`prix ${fmt(d.price)}`);
  if (Number.isFinite(d.rsi)) parts.push(`RSI ${d.rsi}${d.rsi >= 70 ? ' (surachat)' : d.rsi <= 30 ? ' (survente)' : ''}`);
  if (Number.isFinite(d.atr)) parts.push(`ATR ${d.atr}`);
  if (Number.isFinite(d.vwap) && Number.isFinite(d.price)) parts.push(`${d.price > d.vwap ? 'au-dessus' : 'sous'} VWAP ${d.vwap}`);
  if (Number.isFinite(d.ema50) && Number.isFinite(d.ema200)) parts.push(`EMA50 ${d.ema50 > d.ema200 ? '>' : '<'} EMA200`);
  if (d.htfBias) parts.push(`biais HTF ${d.htfBias}`);
  return parts.join(' | ') || 'valeurs reçues';
}

function applyIndicators(d) {
  if (d.htfBias) setState({ htfOverride: d.htfBias });
  ['dxy', 'us10y'].forEach((k) => {
    if (d[k] === 'UP' || d[k] === 'DOWN') { prefs[k] = d[k]; $(k).value = d[k]; }
  });
  persist();
  if (Number.isFinite(d.price) && state.mode === 'USER') {
    const last = state.candles[state.candles.length - 1];
    const updated = { ...last, c: d.price, h: Math.max(last.h, d.price), l: Math.min(last.l, d.price) };
    setState({ candles: [...state.candles.slice(0, -1), updated] });
  } else if (Number.isFinite(d.price)) {
    tape.info('WEBHOOK', 'Prix reçu non appliqué : la simulation reste fictive. Chargez un CSV OHLC pour analyser des données réelles.');
  }
  tape.info('WEBHOOK', describeIndicators(d));
}

function applyMacro(d) {
  const existing = state.events.find((e) => e.type === d.type && (!Number.isFinite(d.t) || Math.abs(e.t - d.t) < 60_000) && e.t + 86400000 > Date.now());
  const base = existing ?? createEvent({ type: d.type, t: d.t });
  const merged = { ...base, previous: d.previous ?? base.previous, consensus: d.consensus ?? base.consensus, actual: d.actual ?? base.actual };
  setState({ events: upsertEvent(state.events, merged) });
  prefs.manualEvents = upsertEvent(prefs.manualEvents.filter((e) => e.t > Date.now() - 86400000), merged);
  persist();
  const impact = surpriseImpact(merged);
  tape.info('MACRO', `${EVENT_TYPES[d.type].label} — Préc. ${fmt(merged.previous)} / Cons. ${fmt(merged.consensus)} / Réel ${fmt(merged.actual)} → XAU ${impact.bias}`);
}

function handleParse() {
  const result = parseInput($('data-input').value);
  if (result.kind === 'error') return tape.alert('PARSER', result.error);
  if (result.kind === 'candles') {
    if (result.data.length < MIN_USER_CANDLES) return tape.alert('PARSER', `${result.data.length} bougies : minimum ${MIN_USER_CANDLES} requis`);
    setState({ mode: 'USER', candles: result.data, memory: { ...state.memory, candleT: null } });
    refreshBacktest();
    tape.info('FEED', `${result.data.length} bougies chargées (${result.warnings.join(', ') || 'aucun rejet'}) — mode DONNÉES UTILISATEUR`);
  } else if (result.kind === 'macro') {
    try { applyMacro(result.data); } catch (err) { return tape.alert('PARSER', err.message); }
  } else {
    applyIndicators(result.data);
  }
  return update();
}

function bindControls() {
  $('dxy').value = prefs.dxy;
  $('us10y').value = prefs.us10y;
  $('r-equity').value = prefs.equity;
  $('r-risk').value = prefs.riskPct;
  $('sim-base').value = prefs.base;
  $('sim-seed').value = prefs.seed;
  ['dxy', 'us10y'].forEach((id) => $(id).addEventListener('change', () => { prefs[id] = $(id).value; persist(); update(); }));
  $('risk-form').addEventListener('submit', (e) => e.preventDefault());
  $('risk-form').addEventListener('input', (e) => {
    if (e.target.id === 'r-entry' || e.target.id === 'r-stop') $('r-auto').checked = false;
    prefs.equity = Number($('r-equity').value) || prefs.equity;
    prefs.riskPct = Number($('r-risk').value) || prefs.riskPct;
    persist();
    updateRisk(state.analysis?.plan ?? null);
  });
  $('r-auto').addEventListener('change', () => updateRisk(state.analysis?.plan ?? null));
  $('r-equity').addEventListener('change', refreshBacktest);
  $('r-risk').addEventListener('change', refreshBacktest);
  $('parse-btn').addEventListener('click', handleParse);
  $('sim-btn').addEventListener('click', () => {
    prefs.base = Number($('sim-base').value) || 2650;
    prefs.seed = Math.trunc(Number($('sim-seed').value)) || 42;
    persist();
    loadSimulation();
    update();
  });
  $('clear-log').addEventListener('click', () => tape.clear());
  bindTabs();
}

function bindTabs() {
  const tabs = [['tab-engine', 'panel-engine'], ['tab-tv', 'panel-tv']];
  tabs.forEach(([tabId]) => $(tabId).addEventListener('click', () => {
    tabs.forEach(([t, p]) => {
      const active = t === tabId;
      $(t).setAttribute('aria-selected', String(active));
      $(p).hidden = !active;
    });
    if (tabId === 'tab-tv') mountTradingView($('panel-tv'), tape);
    else update();
  }));
}

function boot() {
  const now = Date.now();
  const manual = (prefs.manualEvents ?? []).filter((e) => EVENT_TYPES[e.type] && Number.isFinite(e.t));
  const events = manual.reduce((acc, e) => upsertEvent(acc, Object.freeze({ ...e })), defaultCalendar(now));
  setState({ events });
  bindControls();
  tape.info('BOOT', 'XAU/USD INSTITUTIONAL ENGINE — moteur SMC/ICT initialisé, radar NFP actif');
  loadSimulation();
  update();
  setInterval(update, LOOP_MS);
}

boot();
