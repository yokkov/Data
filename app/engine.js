/*
 * Neonwave copy-engine — SIMULATION ONLY.
 *
 * Pure, deterministic functions (seeded RNG) that model a memecoin
 * copy-trading bot. Nothing here touches a wallet, a private key or a
 * real exchange. Outcomes are drawn from a deliberately realistic
 * distribution: most memecoin trades lose money.
 *
 * Works in the browser (window.NeonEngine) and in Node (module.exports).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeonEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FEE_RATE = 0.012; // swap fees + priority fee + slippage, per round trip
  const DEFAULT_FILTERS = Object.freeze({
    maxDevPct: 5,
    maxTop10Pct: 35,
    allowBundled: false,
    requireLpLocked: true,
    maxChange1hPct: 100,
    minSmartWallets: 3,
  });

  const SYLLABLES = ['PER', 'RO', 'JIM', 'MY', 'FLO', 'KI', 'BON', 'ZO', 'WIF', 'NEKO',
    'PEP', 'DOGE', 'MOO', 'GRU', 'LUNA', 'TATE', 'BRR', 'CHAD', 'POP', 'SNIF'];

  /** mulberry32 — small seeded PRNG, returns floats in [0, 1). */
  function createRng(seed) {
    let a = (seed >>> 0) || 1;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function between(rng, min, max) {
    return min + rng() * (max - min);
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  function base58(rng, length) {
    const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let out = '';
    for (let i = 0; i < length; i += 1) out += alphabet[Math.floor(rng() * alphabet.length)];
    return out;
  }

  /** Random fake token with the on-chain metrics the filters look at. */
  function generateToken(rng) {
    const symbol = '$' + pick(rng, SYLLABLES) + (rng() < 0.5 ? pick(rng, SYLLABLES) : '');
    return Object.freeze({
      symbol,
      mint: base58(rng, 6) + '…' + base58(rng, 4),
      marketCap: Math.round(between(rng, 40_000, 900_000)),
      volume24h: Math.round(between(rng, 150_000, 4_000_000)),
      txns24h: Math.round(between(rng, 2_000, 90_000)),
      smartWallets: Math.floor(between(rng, 0, 9)),
      devPct: round(between(rng, 0, 7), 1),
      top10Pct: round(between(rng, 15, 42), 1),
      bundled: rng() < 0.15,
      lpLocked: rng() < 0.85,
      change1hPct: Math.round(between(rng, -40, 160)),
    });
  }

  /** Runs the safety checklist. Returns every check so the UI can show them. */
  function evaluateFilters(token, filters) {
    const f = { ...DEFAULT_FILTERS, ...(filters || {}) };
    const checks = [
      { label: `dev wallet < ${f.maxDevPct}%`, ok: token.devPct < f.maxDevPct },
      { label: `top 10 < ${f.maxTop10Pct}%`, ok: token.top10Pct < f.maxTop10Pct },
      { label: 'no bundled buys', ok: f.allowBundled || !token.bundled },
      { label: 'LP locked', ok: !f.requireLpLocked || token.lpLocked },
      { label: `not +${f.maxChange1hPct}% in 1h`, ok: token.change1hPct < f.maxChange1hPct },
      { label: `${f.minSmartWallets}+ smart wallets`, ok: token.smartWallets >= f.minSmartWallets },
    ];
    return Object.freeze({ passed: checks.every((c) => c.ok), checks });
  }

  /**
   * Draws the price multiple reached on exit.
   * Filtered tokens do somewhat better, but the expected value stays
   * close to zero or negative after fees — like the real thing.
   */
  function drawExitMultiple(rng, passedFilters) {
    const r = rng();
    const rugOdds = passedFilters ? 0.2 : 0.3;
    const lossOdds = passedFilters ? 0.45 : 0.4;
    const smallWinOdds = passedFilters ? 0.25 : 0.22;
    if (r < rugOdds) return between(rng, 0.02, 0.3); // rug / dump
    if (r < rugOdds + lossOdds) return between(rng, 0.5, 0.95); // stop-loss
    if (r < rugOdds + lossOdds + smallWinOdds) return between(rng, 1.05, 1.8); // small win
    return between(rng, 1.8, 3.5); // runner
  }

  /** Simulates one copied trade. Size is in SOL. */
  function simulateTrade(rng, token, sizeSol, opts) {
    if (!(sizeSol > 0)) throw new RangeError('sizeSol must be a positive number');
    const passed = opts && typeof opts.passedFilters === 'boolean'
      ? opts.passedFilters
      : evaluateFilters(token).passed;
    const multiple = drawExitMultiple(rng, passed);
    const gross = sizeSol * multiple;
    const fees = sizeSol * FEE_RATE;
    const pnlSol = gross - sizeSol - fees;
    return Object.freeze({
      symbol: token.symbol,
      sizeSol,
      multiple: round(multiple, 3),
      pnlSol: round(pnlSol, 4),
      pnlPct: round((pnlSol / sizeSol) * 100, 1),
      latencyMs: Math.round(between(rng, 180, 900)),
    });
  }

  function createState(startSol, solUsd) {
    if (!(startSol > 0)) throw new RangeError('startSol must be a positive number');
    if (!(solUsd > 0)) throw new RangeError('solUsd must be a positive number');
    return Object.freeze({
      startSol,
      balanceSol: startSol,
      solUsd,
      trades: Object.freeze([]),
      equityCurve: Object.freeze([startSol]),
      athSol: startSol,
    });
  }

  /** Returns a new state with the trade applied (never mutates). */
  function applyTrade(state, trade) {
    const balanceSol = round(state.balanceSol + trade.pnlSol, 6);
    return Object.freeze({
      ...state,
      balanceSol,
      trades: Object.freeze([...state.trades, trade]),
      equityCurve: Object.freeze([...state.equityCurve, balanceSol]),
      athSol: Math.max(state.athSol, balanceSol),
    });
  }

  function computeStats(state) {
    const { trades, startSol, balanceSol, solUsd } = state;
    const wins = trades.filter((t) => t.pnlSol > 0);
    const best = trades.reduce((b, t) => (b === null || t.pnlSol > b.pnlSol ? t : b), null);
    const worst = trades.reduce((w, t) => (w === null || t.pnlSol < w.pnlSol ? t : w), null);
    const pnlSol = balanceSol - startSol;
    return Object.freeze({
      tradeCount: trades.length,
      winRate: trades.length ? wins.length / trades.length : null,
      pnlSol: round(pnlSol, 4),
      pnlUsd: round(pnlSol * solUsd, 2),
      pnlPct: round((pnlSol / startSol) * 100, 1),
      roi: round(balanceSol / startSol, 2),
      equityUsd: round(balanceSol * solUsd, 2),
      bestUsd: best ? round(best.pnlSol * solUsd, 2) : null,
      worstUsd: worst && worst.pnlSol < 0 ? round(worst.pnlSol * solUsd, 2) : null,
      isAth: trades.length > 0 && balanceSol >= state.athSol,
    });
  }

  function round(value, digits) {
    const f = 10 ** digits;
    return Math.round(value * f) / f;
  }

  return Object.freeze({
    FEE_RATE,
    DEFAULT_FILTERS,
    createRng,
    generateToken,
    evaluateFilters,
    simulateTrade,
    createState,
    applyTrade,
    computeStats,
  });
});
