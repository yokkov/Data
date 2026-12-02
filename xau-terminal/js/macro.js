/*
 * Live macro context for XAU/USD: US Dollar Index (DXY), US 10-year yield and NFP payrolls.
 * - DXY (DX-Y.NYB) and 10Y (^TNX): Yahoo Finance chart API, unofficial and free, hourly bars.
 * - NFP: FRED series PAYEMS (total nonfarm payrolls, thousands). The monthly change is the headline
 *   NFP figure; FRED publishes it shortly after the BLS release. Prior months get revised.
 * The reading is context only: it never validates or blocks a setup (not backtested yet).
 */
(function (root) {
  'use strict';

  const L = typeof module !== 'undefined' && module.exports ? require('./live.js') : root.XauLive;

  const DXY_URL = 'https://query1.finance.yahoo.com/v8/finance/chart/DX-Y.NYB?interval=1h&range=2d';
  const US10Y_URL = 'https://query1.finance.yahoo.com/v8/finance/chart/%5ETNX?interval=1h&range=2d';
  const PAYEMS_URL = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=PAYEMS&cosd=2025-01-01';

  // Moves smaller than these are read as flat.
  const DXY_FLAT_PCT = 0.1;
  const YIELD_FLAT_BP = 2;

  /** Text of a TinyFish fetch_content result (first URL), or the value itself when it is already text. */
  function fetchedText(payload) {
    if (typeof payload === 'string') {
      const env = payload.trim().startsWith('{') ? L.extractJson(payload) : null;
      return env && Array.isArray(env.results) ? fetchedText(env) : payload;
    }
    if (payload && Array.isArray(payload.results)) {
      const first = payload.results[0];
      return first && typeof first.text === 'string' ? first.text : null;
    }
    return null;
  }

  /** Yahoo chart JSON → { symbol, price, prevClose, change, changePct, time } or null. */
  function parseYahooChart(payload) {
    const data = L.extractJson(fetchedText(payload));
    const res = data && data.chart && Array.isArray(data.chart.result) ? data.chart.result[0] : null;
    const meta = res && res.meta;
    if (!meta) return null;
    const price = Number(meta.regularMarketPrice);
    const prev = Number(meta.chartPreviousClose !== undefined ? meta.chartPreviousClose : meta.previousClose);
    if (!Number.isFinite(price) || !Number.isFinite(prev) || prev === 0) return null;
    return {
      symbol: meta.symbol,
      price,
      prevClose: prev,
      change: price - prev,
      changePct: ((price - prev) / prev) * 100,
      time: Number.isFinite(Number(meta.regularMarketTime)) ? Number(meta.regularMarketTime) * 1000 : null,
    };
  }

  /** FRED fredgraph.csv → [{ date: 'YYYY-MM-DD', value }] (blank observations dropped). */
  function parseFredCsv(payload) {
    const text = fetchedText(payload);
    if (typeof text !== 'string') return null;
    const rows = text.split(/\r?\n/).slice(1)
      .map((line) => line.split(','))
      .filter((p) => p.length >= 2 && /^\d{4}-\d{2}-\d{2}$/.test(p[0]) && p[1] !== '' && Number.isFinite(Number(p[1])))
      .map((p) => ({ date: p[0], value: Number(p[1]) }));
    return rows.length > 0 ? rows : null;
  }

  /** Monthly payroll changes (K) by reference month 'YYYY-MM' from PAYEMS levels. */
  function payrollChanges(obs) {
    const out = {};
    for (let i = 1; i < (obs || []).length; i++) out[obs[i].date.slice(0, 7)] = Math.round(obs[i].value - obs[i - 1].value);
    return out;
  }

  /** Fill NFP events' actual (reference month) and previous (month before) from payroll changes. Immutable. */
  function applyPayrolls(events, changes) {
    return events.map((e) => {
      if (e.kind !== 'NFP' || !e.refMonth) return e;
      const [y, m] = e.refMonth.split('-').map(Number);
      const prevMonth = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
      const actual = changes[e.refMonth];
      const previous = changes[prevMonth];
      return Object.assign({}, e, {
        actual: Number.isFinite(actual) ? actual : e.actual,
        previous: Number.isFinite(previous) ? previous : e.previous,
      });
    });
  }

  function direction(value, flat) {
    if (!Number.isFinite(value)) return null;
    return value > flat ? 'UP' : value < -flat ? 'DOWN' : 'FLAT';
  }

  /**
   * First-order reading for gold: a weaker dollar and lower yields support it, the reverse weighs on it.
   * Returns { dollar, yields, pressure: SOUTIEN|PRESSION|MIXTE, vsBias: ALIGNÉ|CONTRAIRE|NEUTRE|null }.
   */
  function macroReading(dxy, us10y, bias) {
    const dollar = direction(dxy ? dxy.changePct : NaN, DXY_FLAT_PCT);
    const yields = direction(us10y ? us10y.change * 100 : NaN, YIELD_FLAT_BP); // ^TNX quotes the yield in %
    if (!dollar || !yields) return null;
    const score = (dollar === 'DOWN' ? 1 : dollar === 'UP' ? -1 : 0) + (yields === 'DOWN' ? 1 : yields === 'UP' ? -1 : 0);
    const pressure = score > 0 ? 'SOUTIEN' : score < 0 ? 'PRESSION' : 'MIXTE';
    let vsBias = null;
    if (bias === 'HAUSSIER' || bias === 'BAISSIER') {
      const wants = bias === 'HAUSSIER' ? 'SOUTIEN' : 'PRESSION';
      vsBias = pressure === 'MIXTE' ? 'NEUTRE' : pressure === wants ? 'ALIGNÉ' : 'CONTRAIRE';
    }
    return { dollar, yields, pressure, vsBias };
  }

  const ARROW = { UP: '↑', DOWN: '↓', FLAT: '→' };

  /** One French line for logs and alerts. */
  function describeMacro(dxy, us10y, reading, bias) {
    if (!dxy || !us10y || !reading) return 'Contexte macro : N/D.';
    const sign = (v) => (v >= 0 ? '+' : '') + v;
    const bias_ = reading.vsBias ? ' (' + reading.vsBias.toLowerCase() + ' au biais ' + bias + ')' : '';
    return 'Contexte macro : DXY ' + dxy.price.toFixed(2) + ' ' + ARROW[reading.dollar] + ' ' + sign(dxy.changePct.toFixed(2)) + ' %' +
      ' · US10Y ' + us10y.price.toFixed(2) + ' % ' + ARROW[reading.yields] + ' ' + sign(Math.round(us10y.change * 100)) + ' pb' +
      ' → ' + reading.pressure.toLowerCase() + ' pour l’or' + bias_ + '.';
  }

  const QUOTE_REFRESH_MS = 10 * 60 * 1000;
  const PAYEMS_REFRESH_MS = 30 * 60 * 1000;

  /**
   * Watch DXY, US10Y and PAYEMS through the TinyFish connector (artifact `mcp` capability).
   * handlers: onQuote(key 'dxy'|'us10y', quote), onPayrolls(changes), onStatus({ source, ok, message }).
   * Resolves false when connectors are unavailable in this view.
   */
  async function connect(handlers) {
    const claude = root.claude;
    if (!claude || typeof claude.use !== 'function') return false;
    let mcp = null;
    try {
      mcp = await claude.use('mcp');
    } catch (err) {
      mcp = null;
    }
    if (!mcp) return false;
    const watch = (source, url, refreshMs, onData) => mcp.watchTool('TinyFish', 'fetch_content', { urls: [url], format: 'markdown', ttl: 0 }, (ev) => {
      if (ev.type === 'error') return handlers.onStatus({ source, ok: false, message: L.errorText(ev.error, 'TinyFish') });
      const ok = onData(ev.result);
      handlers.onStatus({ source, ok, message: ok ? '' : source + ' : réponse illisible.' });
    }, { cache: { staleTime: refreshMs / 2, gcTime: 60 * 60 * 1000 }, refetchInterval: refreshMs });

    const quote = (key) => (result) => {
      const q = parseYahooChart(L.payloadOf(result));
      if (q) handlers.onQuote(key, q);
      return !!q;
    };
    watch('dxy', DXY_URL, QUOTE_REFRESH_MS, quote('dxy'));
    watch('us10y', US10Y_URL, QUOTE_REFRESH_MS, quote('us10y'));
    watch('payems', PAYEMS_URL, PAYEMS_REFRESH_MS, (result) => {
      const obs = parseFredCsv(L.payloadOf(result));
      if (obs) handlers.onPayrolls(payrollChanges(obs));
      return !!obs;
    });
    return true;
  }

  const api = {
    DXY_URL, US10Y_URL, PAYEMS_URL, connect,
    fetchedText, parseYahooChart, parseFredCsv, payrollChanges, applyPayrolls, macroReading, describeMacro,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XauMacro = api;
})(typeof window !== 'undefined' ? window : globalThis);
