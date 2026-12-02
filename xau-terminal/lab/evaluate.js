/*
 * Statistics and the pre-registered validation protocol for lab configurations.
 * Rules fixed BEFORE looking at results (2026-12-02):
 *   - in-sample (IS) = first half of the history by candle count, out-of-sample (OOS) = second half;
 *   - a configuration is VALIDATED only if, after costs, in BOTH halves:
 *       expectancy > +0.10 R per trade and profit factor > 1.2,
 *     with at least 100 trades in total and 40 in the OOS half;
 *   - the realistic drawdown is the 95th percentile of max drawdown over 1,000 random trade orders.
 */
'use strict';

const CRITERIA = Object.freeze({ minExpectancyR: 0.1, minProfitFactor: 1.2, minTrades: 100, minOosTrades: 40 });
const MC_RUNS = 1000;

function round(v, d) {
  const f = Math.pow(10, d === undefined ? 2 : d);
  return Math.round(v * f) / f;
}

function stats(trades) {
  const n = trades.length;
  if (n === 0) return { n: 0, expectancyR: null, profitFactor: null, winRate: null, totalR: 0 };
  let gains = 0;
  let losses = 0;
  let wins = 0;
  trades.forEach((t) => {
    if (t.r > 0) { gains += t.r; wins++; } else losses -= t.r;
  });
  const total = gains - losses;
  return {
    n,
    winRate: round(wins / n),
    expectancyR: round(total / n, 3),
    totalR: round(total, 1),
    profitFactor: losses > 0 ? round(gains / losses) : null,
  };
}

function maxDrawdown(rs) {
  let cum = 0;
  let peak = 0;
  let dd = 0;
  rs.forEach((r) => {
    cum += r;
    peak = Math.max(peak, cum);
    dd = Math.max(dd, peak - cum);
  });
  return dd;
}

/** Seeded PRNG (mulberry32) so reports are reproducible. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 95th percentile of max drawdown (R) over shuffled trade orders. */
function monteCarloDrawdown(trades, runs, seed) {
  if (trades.length === 0) return null;
  const rand = rng(seed || 7);
  const rs = trades.map((t) => t.r);
  const dds = [];
  for (let k = 0; k < (runs || MC_RUNS); k++) {
    const a = rs.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    dds.push(maxDrawdown(a));
  }
  dds.sort((x, y) => x - y);
  return round(dds[Math.floor(0.95 * (dds.length - 1))], 1);
}

function passes(s) {
  return s.n > 0 && s.expectancyR > CRITERIA.minExpectancyR && s.profitFactor !== null && s.profitFactor > CRITERIA.minProfitFactor;
}

/** Split by the index of the candle where each trade closed, then apply the protocol. */
function evaluate(trades, splitIndex) {
  const is = trades.filter((t) => t.i < splitIndex);
  const oos = trades.filter((t) => t.i >= splitIndex);
  const all = stats(trades);
  const sIs = stats(is);
  const sOos = stats(oos);
  const validated = passes(sIs) && passes(sOos) && all.n >= CRITERIA.minTrades && sOos.n >= CRITERIA.minOosTrades;
  return {
    all, is: sIs, oos: sOos, validated,
    long: stats(trades.filter((t) => t.direction === 'LONG')),
    short: stats(trades.filter((t) => t.direction === 'SHORT')),
    oosLong: stats(oos.filter((t) => t.direction === 'LONG')),
    oosShort: stats(oos.filter((t) => t.direction === 'SHORT')),
    maxDrawdownR: round(maxDrawdown(trades.map((t) => t.r)), 1),
    mcDrawdown95R: monteCarloDrawdown(trades),
  };
}

module.exports = { CRITERIA, stats, maxDrawdown, monteCarloDrawdown, evaluate };
