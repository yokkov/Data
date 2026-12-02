// Parser d'entrées utilisateur : webhook JSON TradingView, valeurs d'indicateurs, CSV OHLC, données macro.
// Toute donnée externe est validée ; tout symbole autre que XAU/USD est rejeté.
import { EVENT_TYPES } from './macro.js';

const XAU_PATTERN = /^(?:[A-Z0-9_]+:)?XAU[\/_\- ]?USD[A-Z.]*$/;
const INDICATOR_KEYS = Object.freeze({
  rsi: 'rsi', atr: 'atr', vwap: 'vwap', ema50: 'ema50', ema_50: 'ema50', ema200: 'ema200', ema_200: 'ema200',
  price: 'price', close: 'price', htf_high: 'htfHigh', htf_low: 'htfLow', dxy: 'dxy', us10y: 'us10y',
});
const MAX_INPUT_CHARS = 500_000;
const MAX_CANDLES = 5000;

export function isXauSymbol(symbol) {
  return typeof symbol === 'string' && XAU_PATTERN.test(symbol.trim().toUpperCase());
}

const num = (v) => {
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

function normalizeDirection(v) {
  const s = String(v ?? '').trim().toUpperCase();
  if (['UP', 'BULL', 'BULLISH', 'HAUSSIER', 'LONG', 'BUY'].includes(s)) return 'UP';
  if (['DOWN', 'BEAR', 'BEARISH', 'BAISSIER', 'SHORT', 'SELL'].includes(s)) return 'DOWN';
  return null;
}

function parseTime(v) {
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
  const asNum = Number(v);
  if (Number.isFinite(asNum)) return asNum < 1e12 ? asNum * 1000 : asNum;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

function validCandle(c) {
  return c && [c.t, c.o, c.h, c.l, c.c].every(Number.isFinite) && c.h >= Math.max(c.o, c.c) && c.l <= Math.min(c.o, c.c);
}

function toCandle(raw) {
  const c = {
    t: parseTime(raw.time ?? raw.t ?? raw.timestamp),
    o: num(raw.open ?? raw.o), h: num(raw.high ?? raw.h), l: num(raw.low ?? raw.l), c: num(raw.close ?? raw.c),
  };
  return validCandle(c) ? c : null;
}

function sanitizeCandles(list) {
  const parsed = list.slice(0, MAX_CANDLES).map(toCandle);
  const valid = parsed.filter(Boolean).sort((a, b) => a.t - b.t);
  return { candles: valid.filter((c, i) => i === 0 || c.t !== valid[i - 1].t), rejected: parsed.length - valid.length };
}

function parseMacroJson(obj) {
  const type = String(obj.event ?? obj.type ?? '').toUpperCase();
  if (!EVENT_TYPES[type]) return { kind: 'error', error: `Événement macro non supporté : ${type}` };
  return {
    kind: 'macro',
    data: { type, t: parseTime(obj.time ?? obj.t), previous: num(obj.previous), consensus: num(obj.consensus), actual: num(obj.actual) },
  };
}

function parseIndicatorObject(obj) {
  const data = {};
  for (const [key, value] of Object.entries(obj)) {
    const target = INDICATOR_KEYS[key.toLowerCase()];
    if (!target) continue;
    data[target] = target === 'dxy' || target === 'us10y' ? (normalizeDirection(value) ?? num(value)) : num(value);
  }
  const bias = normalizeDirection(obj.htf_bias ?? obj.bias);
  if (bias) data.htfBias = bias === 'UP' ? 'BULLISH' : 'BEARISH';
  return data;
}

function parseJson(obj) {
  if (Array.isArray(obj)) return candleResult(obj);
  if (typeof obj !== 'object' || obj === null) return { kind: 'error', error: 'JSON inattendu' };
  if (obj.event || (obj.type && EVENT_TYPES[String(obj.type).toUpperCase()])) return parseMacroJson(obj);
  const symbol = obj.ticker ?? obj.symbol ?? obj.pair;
  if (symbol !== undefined && !isXauSymbol(symbol)) {
    return { kind: 'error', error: `Actif refusé : ${String(symbol).slice(0, 24)} — terminal XAU/USD uniquement` };
  }
  if (Array.isArray(obj.candles)) return candleResult(obj.candles);
  const data = parseIndicatorObject(obj);
  if (!Object.keys(data).length) return { kind: 'error', error: 'Aucun champ exploitable (price, rsi, atr, vwap, ema50, ema200, dxy, us10y, htf_bias)' };
  return { kind: 'webhook', data, symbol: symbol ?? 'XAUUSD' };
}

function candleResult(list) {
  const { candles, rejected } = sanitizeCandles(list);
  if (!candles.length) return { kind: 'error', error: 'Aucune bougie OHLC valide' };
  return { kind: 'candles', data: candles, warnings: rejected ? [`${rejected} ligne(s) rejetée(s)`] : [] };
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  const header = lines[0].toLowerCase().split(/[,;\t]/).map((h) => h.trim());
  const hasHeader = header.some((h) => ['open', 'high', 'low', 'close', 'time'].includes(h));
  const cols = hasHeader ? header : ['time', 'open', 'high', 'low', 'close'];
  const rows = (hasHeader ? lines.slice(1) : lines).map((line) => {
    const cells = line.split(/[,;\t]/).map((c) => c.trim());
    return Object.fromEntries(cols.map((k, i) => [k, cells[i]]));
  });
  return candleResult(rows);
}

function parseKeyValues(text) {
  const obj = {};
  const re = /([A-Za-z_][A-Za-z0-9_]*)\s*[:=]?\s*(-?\d+(?:[.,]\d+)?|UP|DOWN|BULLISH|BEARISH|HAUSSIER|BAISSIER)\b/gi;
  let m;
  while ((m = re.exec(text)) !== null) obj[m[1]] = m[2];
  const symbolMatch = text.match(/\b(?:[A-Z0-9_]+:)?[A-Z]{3,4}\/?(?:USDT|USD|EUR|JPY|GBP|CHF|AUD|CAD|NZD|BTC)\b/);
  if (symbolMatch && !isXauSymbol(symbolMatch[0])) {
    return { kind: 'error', error: `Actif refusé : ${symbolMatch[0]} — terminal XAU/USD uniquement` };
  }
  const data = parseIndicatorObject(obj);
  if (!Object.keys(data).length) return { kind: 'error', error: 'Format non reconnu (JSON, CSV OHLC ou "RSI=42 ATR=12.5")' };
  return { kind: 'indicators', data };
}

/** Point d'entrée unique du parser. */
export function parseInput(text) {
  if (typeof text !== 'string' || !text.trim()) return { kind: 'error', error: 'Entrée vide' };
  if (text.length > MAX_INPUT_CHARS) return { kind: 'error', error: 'Entrée trop volumineuse' };
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return parseJson(JSON.parse(trimmed));
    } catch {
      return { kind: 'error', error: 'JSON invalide' };
    }
  }
  const firstLine = trimmed.split(/\r?\n/)[0];
  if ((firstLine.match(/[,;\t]/g) ?? []).length >= 3) return parseCsv(trimmed);
  return parseKeyValues(trimmed);
}
