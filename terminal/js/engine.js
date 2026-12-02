// Moteur d'analyse institutionnelle XAU/USD : assemble structure, confluence et plan d'exécution.
import { EQUAL_LEVEL_ATR, SL_BUFFER_ATR, MIN_RR, MIN_VALID_SCORE, MAX_SCORE } from './config.js';
import { atr, htfBias } from './indicators.js';
import {
  findSwings, sessionLevels, liquidityPools, detectSweep, detectMSS,
  findFVGs, findOrderBlock, dealingRange, rangePosition,
} from './smc.js';
import { getSession } from './sessions.js';
import { lockState, isNewsImminent } from './macro.js';

const MIN_CANDLES = 30;

/** Corrélation inter-marchés : l'or évolue normalement à l'inverse du DXY et des rendements US10Y. */
export function intermarket(direction, dxy, us10y) {
  const expected = direction === 'SHORT' ? 'UP' : direction === 'LONG' ? 'DOWN' : null;
  const inputs = [dxy, us10y].filter((v) => v === 'UP' || v === 'DOWN');
  if (!expected || !inputs.length) return { verdict: 'N/A', dxy: dxy ?? 'N/A', us10y: us10y ?? 'N/A' };
  const agree = inputs.filter((v) => v === expected).length;
  const verdict = agree === inputs.length ? 'CONFLUENCE' : agree === 0 ? 'DIVERGENCE' : 'MIXTE';
  return { verdict, dxy: dxy ?? 'N/A', us10y: us10y ?? 'N/A' };
}

function pickPoi(candles, sweep, mss, range) {
  const fvgs = mss ? findFVGs(candles, sweep.index, sweep.direction) : [];
  const ob = findOrderBlock(candles, sweep, mss);
  const isShort = sweep.direction === 'SHORT';
  const inZone = (z) => (isShort ? rangePosition(range, (z.top + z.bottom) / 2) > 0.5 : rangePosition(range, (z.top + z.bottom) / 2) < 0.5);
  const fvg = fvgs.find(inZone) ?? fvgs[0] ?? null;
  return { fvg, ob, zone: fvg ?? ob };
}

function externalTarget(pools, direction, beyond) {
  const isShort = direction === 'SHORT';
  const candidates = pools
    .filter((p) => p.type === (isShort ? 'SSL' : 'BSL'))
    .filter((p) => (isShort ? p.price < beyond : p.price > beyond))
    .sort((a, b) => (isShort ? b.price - a.price : a.price - b.price));
  return candidates[0] ?? null;
}

function buildPlan({ sweep, zone, range, pools, atrValue }) {
  if (!zone) return null;
  const isShort = sweep.direction === 'SHORT';
  const entry = (zone.top + zone.bottom) / 2;
  const buffer = Math.max(SL_BUFFER_ATR * atrValue, 0.3);
  const stop = isShort ? range.high + buffer : range.low - buffer;
  const risk = Math.abs(entry - stop);
  const tp1 = isShort ? range.low : range.high;
  const ext = externalTarget(pools, sweep.direction, tp1);
  const fallback = isShort ? entry - 3 * risk : entry + 3 * risk;
  const tp2 = ext ? ext.price : fallback;
  return {
    direction: sweep.direction,
    zoneTop: zone.top,
    zoneBottom: zone.bottom,
    entry,
    stop,
    tp1,
    tp2,
    tp2Label: ext ? ext.label : 'EXT 3R',
    rr1: Math.abs(tp1 - entry) / risk,
    rr2: Math.abs(tp2 - entry) / risk,
  };
}

function priceState(plan, price) {
  if (!plan) return 'NONE';
  const isShort = plan.direction === 'SHORT';
  if (isShort ? price >= plan.stop : price <= plan.stop) return 'INVALIDATED';
  if (price <= plan.zoneTop && price >= plan.zoneBottom) return 'IN_ZONE';
  const departed = isShort ? price < plan.zoneBottom : price > plan.zoneTop;
  return departed ? 'NO_CHASE' : 'APPROACHING';
}

function checklistFor({ direction, bias, sweep, mss, pdOk, zone, newsClear, lock }) {
  return [
    { id: 'htf', label: 'Biais HTF (H4/H1) aligné', ok: Boolean(direction) && bias.bias === (direction === 'SHORT' ? 'BEARISH' : 'BULLISH'), detail: bias.detail },
    { id: 'sweep', label: 'Prise de liquidité (Sweep BSL/SSL)', ok: Boolean(sweep), detail: sweep ? `${sweep.side} ${sweep.pool.label} @ ${sweep.pool.price.toFixed(2)}` : 'Aucun sweep récent' },
    { id: 'mss', label: 'Cassure de structure (MSS / CHoCH)', ok: Boolean(mss?.displacement), detail: mss ? `${mss.type} ${direction === 'SHORT' ? 'sous' : 'au-dessus de'} ${mss.level.toFixed(2)}${mss.displacement ? ' + déplacement' : ' sans déplacement'}` : 'Structure intacte' },
    { id: 'pd', label: 'Retracement Premium / Discount', ok: pdOk, detail: direction ? (direction === 'SHORT' ? 'Vente requise en Premium (>50%)' : 'Achat requis en Discount (<50%)') : '—' },
    { id: 'poi', label: 'Order Block ou FVG valide', ok: Boolean(zone), detail: zone ? `${zone.top.toFixed(2)} – ${zone.bottom.toFixed(2)}` : 'Aucun POI' },
    { id: 'news', label: 'Aucune annonce NFP/FOMC imminente', ok: newsClear, detail: lock.locked ? `NFP_LOCK : ${lock.event.label}` : newsClear ? 'Fenêtre macro dégagée' : 'Publication < 60 min' },
  ];
}

function statusFor({ lock, sweep, plan, checklist, score, state }) {
  if (lock.locked) return 'NFP_LOCK';
  if (!sweep) return 'SCANNING';
  if (state === 'INVALIDATED') return 'INVALIDATED';
  const mandatory = ['sweep', 'mss', 'pd', 'poi', 'news'].every((id) => checklist.find((c) => c.id === id).ok);
  if (plan && mandatory && score >= MIN_VALID_SCORE && plan.rr2 >= MIN_RR) return 'VALIDATED';
  return 'WATCHING';
}

/**
 * Analyse complète. ctx : { now, events, htfOverride, dxy, us10y }.
 */
export function analyze(candles, ctx = {}) {
  const now = ctx.now ?? (candles.length ? candles[candles.length - 1].t : Date.now());
  const events = ctx.events ?? [];
  const session = getSession(now);
  const lock = lockState(now, events);
  if (candles.length < MIN_CANDLES) {
    return { ready: false, session, lock, reason: `Minimum ${MIN_CANDLES} bougies requis` };
  }
  const price = candles[candles.length - 1].c;
  const atrValue = atr(candles);
  const swings = findSwings(candles);
  const levels = sessionLevels(candles);
  const pools = liquidityPools(candles, swings, levels, EQUAL_LEVEL_ATR * atrValue);
  const sweep = detectSweep(candles, pools);
  const mss = detectMSS(candles, sweep, swings, atrValue);
  const range = dealingRange(candles, sweep);
  const direction = sweep?.direction ?? null;
  const computedBias = htfBias(candles);
  const bias = ctx.htfOverride ? { bias: ctx.htfOverride, detail: `Biais fourni : ${ctx.htfOverride}` } : computedBias;
  const poi = sweep ? pickPoi(candles, sweep, mss, range) : { fvg: null, ob: null, zone: null };
  const plan = sweep && mss ? buildPlan({ sweep, zone: poi.zone, range, pools, atrValue }) : null;
  const pdPos = plan ? rangePosition(range, plan.entry) : null;
  const pdOk = Boolean(plan) && (direction === 'SHORT' ? pdPos > 0.5 : pdPos < 0.5);
  const newsClear = !isNewsImminent(now, events);
  const checklist = checklistFor({ direction, bias, sweep, mss, pdOk, zone: poi.zone, newsClear, lock });
  const score = checklist.filter((c) => c.ok).length;
  const state = priceState(plan, price);
  const status = statusFor({ lock, sweep, plan, checklist, score, state });
  return {
    ready: true, now, price, atr: atrValue, session, lock, levels, pools, swings,
    sweep, mss, range, bias, fvg: poi.fvg, ob: poi.ob, plan, pdPosition: pdPos,
    checklist, score, maxScore: MAX_SCORE, priceState: state, status,
    intermarket: intermarket(direction, ctx.dxy, ctx.us10y),
  };
}
