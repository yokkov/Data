#!/usr/bin/env node
/*
 * Strategy lab: runs every configuration (strategy × H4 regime filter × volatility filter × exit × time stop)
 * on H1 history and applies the pre-registered protocol of lab/evaluate.js.
 *
 * Usage:
 *   bash xau-terminal/scripts/fetch-history.sh 2025-05-01 history.json
 *   node xau-terminal/scripts/lab.js --candles history.json [--cost 0.4] [--out LAB.md]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const L = require(path.join(root, 'js', 'live.js'));
const C = require(path.join(root, 'js', 'calendar.js'));
const E = require(path.join(root, 'js', 'engine.js'));
const { buildSeries } = require(path.join(root, 'lab', 'series.js'));
const { runConfig } = require(path.join(root, 'lab', 'executor.js'));
const { evaluate, CRITERIA } = require(path.join(root, 'lab', 'evaluate.js'));

const GRID = Object.freeze({
  strategy: ['pullback', 'sweep', 'asiaBreakout'],
  regime: [false, true],
  volFilter: [false, true],
  exit: ['BE', 'PARTIAL', 'TRAIL'],
  timeStopBars: [0, 24],
});
const LABELS = { pullback: 'Pullback EMA (actuelle)', sweep: 'Prise de liquidité', asiaBreakout: 'Cassure range Asie' };

function configs() {
  const out = [];
  GRID.strategy.forEach((strategy) => GRID.regime.forEach((regime) => GRID.volFilter.forEach((volFilter) =>
    GRID.exit.forEach((exit) => GRID.timeStopBars.forEach((timeStopBars) =>
      out.push({ strategy, regime, volFilter, exit, timeStopBars }))))));
  return out;
}

function name(cfg) {
  return LABELS[cfg.strategy] + (cfg.regime ? ' + régime H4' : '') + (cfg.volFilter ? ' + filtre ATR' : '') +
    ' · sortie ' + cfg.exit + (cfg.timeStopBars ? ' · stop temps ' + cfg.timeStopBars + ' h' : '');
}

const fx = (v) => (v === null || v === undefined ? '--' : (v >= 0 ? '+' : '') + v.toFixed(2));
const pf = (v) => (v === null || v === undefined ? '--' : v.toFixed(2));

function row(r) {
  const e = r.ev;
  return '| ' + [r.name, e.all.n, fx(e.all.expectancyR), pf(e.all.profitFactor), fx(e.is.expectancyR) + ' (' + e.is.n + ')',
    fx(e.oos.expectancyR) + ' (' + e.oos.n + ')', fx(e.long.expectancyR) + ' (' + e.long.n + ')', fx(e.short.expectancyR) + ' (' + e.short.n + ')',
    e.mcDrawdown95R, e.validated ? '**OUI**' : 'non'].join(' | ') + ' |';
}

function report(results, meta) {
  const head = '| Configuration | Trades | Espérance R | PF | 1re moitié R (n) | 2e moitié R (n) | Achats R (n) | Ventes R (n) | DD 95 % (R) | Validée |\n|---|---|---|---|---|---|---|---|---|---|';
  const sorted = results.slice().sort((a, b) => (b.ev.all.expectancyR || -9) - (a.ev.all.expectancyR || -9));
  const validated = results.filter((r) => r.ev.validated);
  const bestShort = results.filter((r) => r.ev.short.n >= 40).sort((a, b) => b.ev.short.expectancyR - a.ev.short.expectancyR)[0];
  return [
    '# Laboratoire de stratégies XAU/USD',
    '',
    'Généré par `scripts/lab.js` le ' + meta.date + '. Données : ' + meta.source + ', ' + meta.from + ' → ' + meta.to + ' (' + meta.candles + ' bougies H1, ' + meta.missing + ' manquante(s)).',
    'Coûts : ' + meta.cost + ' $/oz par aller-retour. Calendrier NFP/CPI/FOMC appliqué à toutes les configurations. Coupure 1re/2e moitié : ' + meta.split + '.',
    '',
    '## Protocole fixé avant les résultats',
    '- Validée seulement si, **dans chaque moitié**, espérance > +' + CRITERIA.minExpectancyR + ' R et profit factor > ' + CRITERIA.minProfitFactor + ', avec au moins ' + CRITERIA.minTrades + ' trades au total et ' + CRITERIA.minOosTrades + ' dans la 2e moitié.',
    '- DD 95 % : drawdown maximal au 95e centile sur 1 000 ordres de trades tirés au hasard.',
    '- Dans une bougie, les cas ambigus sont comptés contre le trade (stop avant objectif).',
    '',
    '## Verdict',
    validated.length
      ? validated.length + ' configuration(s) validée(s) : ' + validated.map((r) => r.name).join(' ; ') + '.'
      : '**Aucune configuration ne passe le protocole.** Aucune n’est prête pour le réel.',
    bestShort ? 'Meilleures ventes (≥ 40 trades) : ' + bestShort.name + ' → ' + fx(bestShort.ev.short.expectancyR) + ' R sur ' + bestShort.ev.short.n + ' ventes (2e moitié : ' + fx(bestShort.ev.oosShort.expectancyR) + ' R sur ' + bestShort.ev.oosShort.n + ').' : '',
    '',
    '## Toutes les configurations (triées par espérance)',
    head,
    sorted.map(row).join('\n'),
    '',
    'Résultats passés, pas une garantie. Tester ' + results.length + ' variantes augmente le risque qu’une d’elles paraisse bonne par hasard : c’est pourquoi la 2e moitié sert de contrôle. Analyse et simulation, pas un conseil financier.',
    '',
  ].join('\n');
}

function main() {
  const args = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 2) args[argv[i].replace(/^--/, '')] = argv[i + 1];
  if (!args.candles) throw new Error('Il faut --candles <fichier>.');
  const candles = L.parseCandles(fs.readFileSync(args.candles, 'utf8'), Infinity);
  if (!candles || candles.length < 2000) throw new Error('Historique insuffisant (2 000 bougies H1 minimum).');
  const cost = args.cost === undefined ? 0.4 : Number(args.cost);
  const S = buildSeries(candles);
  const eventTimes = C.allEvents().map((e) => Date.parse(e.time));
  const split = Math.floor(candles.length / 2);
  const results = configs().map((cfg) => {
    const trades = runConfig(S, Object.assign({ costPerOz: cost, eventTimes }, cfg));
    return { cfg, name: name(cfg), ev: evaluate(trades, split) };
  });
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const meta = {
    date: new Date().toISOString().slice(0, 10), source: 'Coinbase PAXG-USD H1', cost,
    from: day(candles[0].t), to: day(candles[candles.length - 1].t), candles: candles.length,
    missing: E.countGaps(candles, Infinity).missing, split: day(candles[split].t),
  };
  const md = report(results, meta);
  if (args.out) fs.writeFileSync(args.out, md);
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(results, null, 1));
  process.stdout.write(md);
}

if (require.main === module) {
  try {
    main();
  } catch (err) {
    process.stderr.write('lab: ' + err.message + '\n');
    process.exit(2);
  }
}

module.exports = { configs, GRID };
