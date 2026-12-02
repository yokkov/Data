/*
 * Live XAU/USD data through the viewer's claude.ai connectors (artifact `mcp` capability).
 * - Spot price: gold-api.com XAU endpoint, read through the TinyFish connector (fetch_content).
 * - Structure: Kraken PAXGUSD H1 OHLC (gold-backed token, ~720 contiguous hours), read through the
 *   TinyFish connector too and shifted onto the XAU spot level. Gemini's PAXG history was dropped:
 *   on 2026-12-02 it came back with missing hours and drifted 10–140 $ from the Kraken/Coinbase books.
 * Parsing helpers are pure and exported for tests; `connect` runs only in the artifact viewer.
 */
(function (root) {
  'use strict';

  const SPOT_URL = 'https://api.gold-api.com/price/XAU';
  const SPOT_SERVER = 'TinyFish';
  const SPOT_TOOL = 'fetch_content';
  const CANDLE_URL = 'https://api.kraken.com/0/public/OHLC?pair=PAXGUSD&interval=60';
  const CANDLE_SERVER = 'TinyFish';
  const CANDLE_TOOL = 'fetch_content';
  const CANDLE_SYMBOL = 'PAXGUSD';
  const CANDLE_TF = '1h';
  const SPOT_REFRESH_MS = 5 * 60 * 1000;
  const CANDLE_REFRESH_MS = 5 * 60 * 1000;
  const MAX_CANDLES = 720; // Kraken's full 30 days of H1: previous week for PWH/PWL, and the short in-page backtest
  const STALE_SPOT_MS = 10 * 60 * 1000;

  // Connector text can arrive wrapped in markers (e.g. <tool-output ...>…</tool-output>).
  function extractJson(value) {
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string') return value;
    const starts = [value.indexOf('{'), value.indexOf('[')].filter((i) => i >= 0);
    if (starts.length === 0) return null;
    const start = Math.min.apply(null, starts);
    const end = Math.max(value.lastIndexOf('}'), value.lastIndexOf(']'));
    if (end <= start) return null;
    try {
      return JSON.parse(value.slice(start, end + 1));
    } catch (err) {
      return null;
    }
  }

  function payloadOf(result) {
    if (!result) return null;
    if (result.payload !== undefined) return extractJson(result.payload);
    const block = (result.content || []).find((b) => b && b.type === 'text');
    return block ? extractJson(block.text) : null;
  }

  /** gold-api via TinyFish → { price, updatedAt } or null. */
  function parseSpot(payload) {
    let data = extractJson(payload);
    if (data && Array.isArray(data.results)) {
      const first = data.results[0];
      data = first ? extractJson(first.text) : null;
    }
    if (!data || typeof data !== 'object') return null;
    const price = Number(data.price);
    if (!Number.isFinite(price) || price <= 0) return null;
    if (data.symbol && String(data.symbol).toUpperCase() !== 'XAU') return null;
    const ts = Date.parse(data.updatedAt);
    return { price, updatedAt: Number.isFinite(ts) ? ts : null };
  }

  /**
   * Candle rows → { rows, tsScale }. Accepts Kraken OHLC JSON ({error, result: {PAXGUSD: [[sec, o, h, l, c, …]]}}),
   * that JSON wrapped by TinyFish ({results: [{text}]}), or a bare [[ms, o, h, l, c, …]] array.
   */
  function candleRows(data) {
    if (!data || typeof data !== 'object') return null;
    if (Array.isArray(data)) return { rows: data, tsScale: 1 };
    if (Array.isArray(data.results)) {
      const first = data.results[0];
      return first ? candleRows(extractJson(first.text)) : null;
    }
    if (Array.isArray(data.error) && data.error.length > 0) return null;
    const result = data.result;
    if (!result || typeof result !== 'object') return null;
    const key = Object.keys(result).find((k) => Array.isArray(result[k]));
    return key ? { rows: result[key], tsScale: 1000 } : null;
  }

  /** Candles → oldest-first {t (ms), o, h, l, c}, at most `limit`. */
  function parseCandles(payload, limit) {
    const found = candleRows(extractJson(payload));
    if (!found) return null;
    const candles = found.rows
      .filter((r) => Array.isArray(r) && r.length >= 5 && r.slice(0, 5).every((v) => Number.isFinite(Number(v))))
      .map((r) => ({ t: Number(r[0]) * found.tsScale, o: Number(r[1]), h: Number(r[2]), l: Number(r[3]), c: Number(r[4]) }))
      .sort((a, b) => a.t - b.t);
    if (candles.length === 0) return null;
    return candles.slice(-(limit || MAX_CANDLES));
  }

  /** Shift proxy candles so their last close equals the XAU spot; returns { candles, basis }. */
  function alignToSpot(candles, spot) {
    if (!candles || candles.length === 0 || !Number.isFinite(spot)) return { candles: candles || [], basis: 0 };
    const basis = spot - candles[candles.length - 1].c;
    const shifted = candles.map((k) => ({ t: k.t, o: k.o + basis, h: k.h + basis, l: k.l + basis, c: k.c + basis }));
    return { candles: shifted, basis };
  }

  /** Apply a new spot print to the forming (last) candle. */
  function applySpot(candles, spot) {
    if (!candles || candles.length === 0) return candles;
    const last = candles[candles.length - 1];
    const updated = Object.assign({}, last, { c: spot, h: Math.max(last.h, spot), l: Math.min(last.l, spot) });
    return candles.slice(0, -1).concat([updated]);
  }

  function errorText(err, server) {
    const code = err && err.code;
    switch (code) {
      case 'server_not_connected':
      case 'selection_required':
        return 'Ajoutez le connecteur ' + server + ' dans claude.ai → Réglages → Connecteurs.';
      case 'needs_reauth':
        return 'Reconnectez ' + server + ' dans claude.ai → Réglages → Connecteurs.';
      case 'not_in_manifest':
      case 'approval_required':
      case 'consent_required':
        return 'Accès à ' + server + ' non autorisé pour cette page (menu Permissions de l’artefact).';
      case 'blocked_by_policy':
        return server + ' est bloqué par la politique de votre organisation.';
      case 'server_unavailable':
      case 'rate_limited':
        return server + ' ne répond pas pour le moment, nouvel essai automatique.';
      case 'not_granted':
      case 'capability_disabled':
      case 'capability_removed':
        return 'Connecteurs indisponibles dans cette vue.';
      default:
        return server + ' : ' + ((err && err.message) || 'erreur inconnue') + '.';
    }
  }

  const DENIALS = ['needs_reauth', 'server_not_connected', 'selection_required', 'not_in_manifest',
    'approval_required', 'consent_required', 'blocked_by_policy', 'not_granted', 'capability_disabled', 'capability_removed'];

  /**
   * Connect the live sources. handlers: onSpot({price, updatedAt, storedAt}), onCandles(candles),
   * onStatus({source, ok, message, denied}). Resolves false when connectors are unavailable.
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

    const report = (source, server, err) => handlers.onStatus({
      source, ok: false, message: errorText(err, server), denied: DENIALS.indexOf(err && err.code) >= 0,
    });

    mcp.watchTool(SPOT_SERVER, SPOT_TOOL, { urls: [SPOT_URL], format: 'markdown', ttl: 0 }, (ev) => {
      if (ev.type === 'error') return report('spot', SPOT_SERVER, ev.error);
      const spot = parseSpot(payloadOf(ev.result));
      if (!spot) return handlers.onStatus({ source: 'spot', ok: false, message: 'Réponse spot illisible.', denied: false });
      handlers.onSpot(Object.assign({}, spot, { storedAt: ev.result.cache ? ev.result.cache.storedAt : null }));
      handlers.onStatus({ source: 'spot', ok: true, message: '' });
    }, { cache: { staleTime: SPOT_REFRESH_MS / 2, gcTime: 5 * 60 * 1000 }, refetchInterval: SPOT_REFRESH_MS });

    mcp.watchTool(CANDLE_SERVER, CANDLE_TOOL, { urls: [CANDLE_URL], format: 'markdown', ttl: 0 }, (ev) => {
      if (ev.type === 'error') return report('candles', CANDLE_SERVER, ev.error);
      const candles = parseCandles(payloadOf(ev.result), MAX_CANDLES);
      if (!candles) return handlers.onStatus({ source: 'candles', ok: false, message: 'Bougies illisibles.', denied: false });
      handlers.onCandles(candles);
      handlers.onStatus({ source: 'candles', ok: true, message: '' });
    }, { cache: { staleTime: CANDLE_REFRESH_MS / 2, gcTime: 30 * 60 * 1000 }, refetchInterval: CANDLE_REFRESH_MS });

    return true;
  }

  const api = {
    SPOT_URL, CANDLE_URL, CANDLE_SYMBOL, CANDLE_TF, STALE_SPOT_MS,
    extractJson, payloadOf, parseSpot, parseCandles, alignToSpot, applySpot, errorText, connect,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XauLive = api;
})(typeof window !== 'undefined' ? window : globalThis);
