#!/usr/bin/env node
/*
 * XAU/USD alert scan — same rules as the terminal, for the scheduled push-notification task.
 *
 * Usage:
 *   node xau-terminal/scripts/scan.js --spot <file> --candles <file> [--now <ISO date>]
 *                                     [--dxy <file>] [--us10y <file>] [--payems <file>]
 *     --spot     gold-api.com XAU JSON, or the TinyFish fetch_content result that wraps it
 *     --candles  Kraken OHLC JSON (https://api.kraken.com/0/public/OHLC?pair=PAXGUSD&interval=60),
 *                or the TinyFish fetch_content result that wraps it
 *     --dxy, --us10y  Yahoo chart JSON for DX-Y.NYB and ^TNX (optional: adds the macro context line)
 *     --payems   FRED fredgraph.csv for PAYEMS (optional: NFP actual after the release)
 *     --cb1, --cb2, --cb3  Coinbase PAXG-USD H1 chunks from js/candidate.js coinbaseUrls() (optional:
 *                candidate strategy signals, paper only)
 *
 * Prints one JSON object: { notify, title, message, ... }. Exit code 0 on success, 2 on bad input.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const E = require(path.join(__dirname, '..', 'js', 'engine.js'));
const L = require(path.join(__dirname, '..', 'js', 'live.js'));
const C = require(path.join(__dirname, '..', 'js', 'calendar.js'));
const M = require(path.join(__dirname, '..', 'js', 'macro.js'));
const REF = require(path.join(__dirname, '..', 'js', 'backtest-ref.js'));
const K = require(path.join(__dirname, '..', 'js', 'candidate.js'));

const PRE_ALERT_NOTIFY_MS = 90 * 60 * 1000;
const SWEEP_LOOKBACK = 1; // hourly runs: only the last closed H1 candle, so each sweep is reported once
const HOUR_MS = 60 * 60 * 1000;
const STALE_SPOT_MS = 30 * 60 * 1000;
const CALENDAR_WARN_MS = 30 * 24 * HOUR_MS;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (!key || !key.startsWith('--')) throw new Error('Argument inattendu : ' + key);
    out[key.slice(2)] = argv[i + 1];
  }
  return out;
}

const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : '--');

function describeSetup(setup) {
  const lv = setup.levels;
  return lv.direction + ' zone ' + f2(lv.entryZone[0]) + '–' + f2(lv.entryZone[1]) +
    ' · SL ' + f2(lv.stopLoss) + ' · TP1 ' + f2(lv.tp1) + ' · TP2 ' + f2(lv.tp2) + ' (1:' + lv.rrTp2 + ')';
}

function backtestLine() {
  return 'Backtest ' + REF.from.slice(0, 7) + '→' + REF.to.slice(0, 7) + ' : ' + (REF.expectancyR >= 0 ? '+' : '') + REF.expectancyR.toFixed(2) +
    ' R/trade sur ' + REF.trades + ' trades' + (REF.expectancyR > 0 ? '.' : ' — aucun avantage démontré, prudence.');
}

function nfpLine(radar, events) {
  const e = radar.event && events.find((x) => x.id === radar.event.id);
  if (!e || e.kind !== 'NFP' || !Number.isFinite(e.actual)) return null;
  const s = (v) => (v > 0 ? '+' : '') + v + 'K';
  return '📊 ' + e.name + ' : réel ' + s(e.actual) + (Number.isFinite(e.previous) ? ' (préc. ' + s(e.previous) + ', révisable)' : '') + ' — FRED PAYEMS.';
}

/**
 * Pure scan: returns the alert decision for the given data and time.
 * macro (optional): { dxy, us10y, payrolls } as parsed by js/macro.js.
 */
function scan(spot, rawCandles, now, macro) {
  const nowMs = now.getTime();
  const mx = macro || {};
  const events = M.applyPayrolls(C.allEvents(), mx.payrolls || {});
  const aligned = L.alignToSpot(rawCandles, spot.price).candles;
  const market = E.snapshotFromCandles(aligned);
  const radar = E.radarStatus(now, events);
  const closedMarket = E.isWeekendClosed(now);
  const sessions = closedMarket ? [] : E.activeSessions(now);
  const setup = E.buildSetup(market, radar, sessions);
  const liquidity = E.liquidityLevels(aligned, nowMs);
  const sweeps = E.detectSweeps(aligned.slice(0, -1), liquidity, SWEEP_LOOKBACK);
  const spotAgeMs = Number.isFinite(spot.updatedAt) ? nowMs - spot.updatedAt : null;
  // Holes in the history: the setup checklist already fails; sweeps are suppressed here.
  const gaps = E.countGaps(aligned, E.DATA_QUALITY.WINDOW_MS);
  const dataOk = gaps.missing <= E.DATA_QUALITY.MAX_MISSING;

  // Stateless de-duplication: a setup is new only if it was not already valid one H1 candle earlier.
  const prevNow = new Date(nowMs - HOUR_MS);
  const prevSetup = E.buildSetup(
    E.snapshotFromCandles(aligned.slice(0, -1)),
    E.radarStatus(prevNow, events),
    E.isWeekendClosed(prevNow) ? [] : E.activeSessions(prevNow),
  );
  const setupIsNew = setup.status === 'SETUP_VALIDATED' && !(prevSetup.status === 'SETUP_VALIDATED' &&
    prevSetup.levels && prevSetup.levels.direction === setup.levels.direction);

  const reasons = [];
  if (!closedMarket) {
    if (radar.phase === 'LOCK') reasons.push('⛔ NFP_LOCK : ' + radar.event.name + ' ' + E.formatCountdown(radar.deltaMs) + ' — NO-TRADE.');
    else if (radar.phase === 'POST') reasons.push('⚠️ Post-annonce ' + radar.event.name + ' : attendre la clôture M5/M15 et un retest.');
    else if (radar.phase === 'PRE_ALERT' && radar.deltaMs <= PRE_ALERT_NOTIFY_MS) reasons.push('⏱ ' + radar.event.name + ' dans ' + E.formatCountdown(radar.deltaMs).slice(2) + ' : réduire ou couper l’exposition.');
    if (radar.phase === 'POST' && nfpLine(radar, events)) reasons.push(nfpLine(radar, events));
    if (setupIsNew && dataOk) reasons.push('✅ SETUP_VALIDATED ' + setup.bias + ' : ' + describeSetup(setup) + '.');
    if (dataOk) sweeps.forEach((s) => reasons.push('💧 Prise de liquidité ' + s.side + ' ' + s.id + ' (' + f2(s.price) + '), clôture en retour → lecture ' + s.reading + '.'));
  }
  const stale = spotAgeMs !== null && spotAgeMs > STALE_SPOT_MS;
  // Candidate strategy (paper only): events on the last closed Coinbase candle, reported once per run.
  const candidate = mx.coinbase ? K.analyze(mx.coinbase, events.map((e) => Date.parse(e.time)), nowMs) : null;
  if (candidate && candidate.ready && !closedMarket) {
    const basis = spot.price - candidate.last.c;
    candidate.events.forEach((ev) => reasons.push(K.describeEvent(ev, basis) + ' (papier)'));
  }
  const notify = reasons.length > 0 && !stale;
  const reading = M.macroReading(mx.dxy, mx.us10y, setup.bias);
  const extras = [];
  if (mx.dxy && mx.us10y) extras.push(M.describeMacro(mx.dxy, mx.us10y, reading, setup.bias));
  if (setupIsNew && dataOk) extras.push(backtestLine());
  if (C.coverageEnd() - nowMs < CALENDAR_WARN_MS) extras.push('⚠️ Calendrier macro à mettre à jour (js/calendar.js).');

  return {
    notify,
    title: notify ? 'XAU/USD ' + f2(spot.price) + ' — ' + (reasons.length > 1 ? reasons.length + ' alertes' : 'alerte') : 'XAU/USD ' + f2(spot.price) + ' — RAS',
    message: notify ? reasons.concat(extras).join('\n') + (dataOk ? '' : '\n⚠️ Bougies incomplètes (' + gaps.missing + ' h manquantes sur 72 h) : setup et liquidité ignorés.') : (closedMarket ? 'Marché fermé.' : !dataOk ? 'Bougies incomplètes (' + gaps.missing + ' h manquantes sur 72 h) : aucun signal de setup fiable.' : stale ? 'Prix spot trop ancien (' + Math.round(spotAgeMs / 60000) + ' min) : pas d’alerte.' : setup.status === 'SETUP_VALIDATED' ? 'Setup ' + setup.bias + ' toujours valide (déjà signalé) : ' + describeSetup(setup) + '.' : 'Aucun signal : ' + (setup.status === 'WAIT' ? 'setup en attente (' + setup.checklist.filter((c) => !c.ok).map((c) => c.label).join(', ') + ')' : setup.status) + '.'),
    price: spot.price,
    spotAgeMin: spotAgeMs === null ? null : Math.round(spotAgeMs / 60000),
    session: E.sessionLabel(now),
    radar: { phase: radar.phase, event: radar.event ? radar.event.name : null, countdown: radar.event ? E.formatCountdown(radar.deltaMs) : null },
    setup: { status: setup.status, bias: setup.bias, isNew: setupIsNew, levels: setup.levels },
    indicators: { ema20: market.ema20, ema50: market.ema50, rsi: market.rsi, atr: market.atr },
    liquidity,
    sweeps,
    data: { ok: dataOk, missingCandles72h: gaps.missing },
    macro: { dxy: mx.dxy || null, us10y: mx.us10y || null, reading },
    candidate: candidate ? { ready: candidate.ready, reason: candidate.reason || null, position: candidate.position || null, events: (candidate.events || []).map((e) => e.type) } : null,
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.spot || !args.candles) throw new Error('Il faut --spot et --candles.');
  const spot = L.parseSpot(fs.readFileSync(args.spot, 'utf8'));
  if (!spot) throw new Error('Prix spot illisible dans ' + args.spot);
  const candles = L.parseCandles(fs.readFileSync(args.candles, 'utf8'), 400);
  if (!candles || candles.length < 60) throw new Error('Bougies insuffisantes dans ' + args.candles);
  const now = args.now ? new Date(args.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error('Date --now invalide.');
  // Macro inputs are optional: a missing or unreadable file only drops the context line.
  const optional = (file, parse) => {
    if (!file) return null;
    try {
      return parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      process.stderr.write('scan: ' + file + ' ignoré (' + err.message + ')\n');
      return null;
    }
  };
  const obs = optional(args.payems, M.parseFredCsv);
  const macro = {
    dxy: optional(args.dxy, M.parseYahooChart),
    us10y: optional(args.us10y, M.parseYahooChart),
    payrolls: obs ? M.payrollChanges(obs) : {},
    coinbase: null,
  };
  const chunks = ['cb1', 'cb2', 'cb3'].map((k) => optional(args[k], K.parseCoinbase));
  if (chunks.every(Boolean)) macro.coinbase = K.mergeCandles(chunks, now.getTime());
  process.stdout.write(JSON.stringify(scan(spot, candles, now, macro), null, 2) + '\n');
}

if (require.main === module) {
  try {
    main();
  } catch (err) {
    process.stderr.write('scan: ' + err.message + '\n');
    process.exit(2);
  }
}

module.exports = { scan };
