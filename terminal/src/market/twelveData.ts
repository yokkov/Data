/**
 * Twelve Data client for XAU/USD OHLC candles (server side only: needs the API key).
 * Docs: https://twelvedata.com/docs#time-series
 */

export type FeedTimeframe = 'M5' | 'M15' | 'H1' | 'H4' | 'D1';

export interface RawCandle {
  time: number; // Unix seconds (UTC), candle open time
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type FetchLike = (url: string) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

export const TWELVE_DATA_BASE_URL = 'https://api.twelvedata.com/time_series';
export const XAU_SYMBOL = 'XAU/USD';
export const DEFAULT_OUTPUT_SIZE = 200;

const INTERVALS: Record<FeedTimeframe, string> = {
  M5: '5min',
  M15: '15min',
  H1: '1h',
  H4: '4h',
  D1: '1day',
};

/** Higher timeframe used to judge the HTF bias of each chart timeframe. */
const HIGHER_TIMEFRAME: Record<Exclude<FeedTimeframe, 'D1'>, FeedTimeframe> = {
  M5: 'H1',
  M15: 'H4',
  H1: 'H4',
  H4: 'D1',
};

export function isChartTimeframe(value: unknown): value is Exclude<FeedTimeframe, 'D1'> {
  return value === 'M5' || value === 'M15' || value === 'H1' || value === 'H4';
}

export function higherTimeframeOf(tf: Exclude<FeedTimeframe, 'D1'>): FeedTimeframe {
  return HIGHER_TIMEFRAME[tf];
}

export class MarketDataError extends Error {
  constructor(
    message: string,
    readonly httpStatus: number
  ) {
    super(message);
    this.name = 'MarketDataError';
  }
}

export function buildTimeSeriesUrl(tf: FeedTimeframe, apiKey: string, outputSize = DEFAULT_OUTPUT_SIZE): string {
  const params = new URLSearchParams({
    symbol: XAU_SYMBOL,
    interval: INTERVALS[tf],
    outputsize: String(outputSize),
    timezone: 'UTC',
    order: 'ASC',
    apikey: apiKey,
  });
  return `${TWELVE_DATA_BASE_URL}?${params.toString()}`;
}

/**
 * Validates a Twelve Data time_series payload and converts it to ascending candles.
 * Throws MarketDataError on provider errors or malformed data: never returns partial junk.
 */
export function parseTimeSeries(payload: unknown): RawCandle[] {
  if (!payload || typeof payload !== 'object') {
    throw new MarketDataError('Réponse du fournisseur de données illisible.', 502);
  }
  const body = payload as { status?: unknown; code?: unknown; message?: unknown; values?: unknown };

  if (body.status === 'error') {
    const code = typeof body.code === 'number' ? body.code : 0;
    const status = code === 401 || code === 403 ? 502 : code === 429 ? 429 : 502;
    throw new MarketDataError(`Fournisseur de données en erreur (code ${code || 'inconnu'}).`, status);
  }
  if (!Array.isArray(body.values) || body.values.length === 0) {
    throw new MarketDataError('Aucune bougie XAU/USD renvoyée par le fournisseur.', 502);
  }

  const candles = body.values.map(parseRow);
  return candles.sort((a, b) => a.time - b.time);
}

function parseRow(row: unknown): RawCandle {
  if (!row || typeof row !== 'object') {
    throw new MarketDataError('Bougie mal formée dans la réponse du fournisseur.', 502);
  }
  const r = row as Record<string, unknown>;
  const time = parseUtcDatetime(r.datetime);
  const open = toFinite(r.open);
  const high = toFinite(r.high);
  const low = toFinite(r.low);
  const close = toFinite(r.close);
  const volume = r.volume === undefined ? 0 : toFinite(r.volume) ?? 0;

  if (time === null || open === null || high === null || low === null || close === null) {
    throw new MarketDataError('Bougie mal formée dans la réponse du fournisseur.', 502);
  }
  if (high < Math.max(open, close) || low > Math.min(open, close) || low <= 0) {
    throw new MarketDataError('Bougie incohérente (OHLC) dans la réponse du fournisseur.', 502);
  }
  return { time, open, high, low, close, volume };
}

/** Accepts "YYYY-MM-DD" or "YYYY-MM-DD HH:MM:SS" interpreted as UTC (we request timezone=UTC). */
function parseUtcDatetime(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!match) return null;
  const [, y, mo, d, h = '0', mi = '0', s = '0'] = match;
  const ms = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s));
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

function toFinite(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
}

export async function fetchXauCandles(
  tf: FeedTimeframe,
  apiKey: string,
  fetchImpl: FetchLike,
  outputSize = DEFAULT_OUTPUT_SIZE
): Promise<RawCandle[]> {
  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = await fetchImpl(buildTimeSeriesUrl(tf, apiKey, outputSize));
  } catch {
    throw new MarketDataError('Fournisseur de données injoignable.', 502);
  }
  if (!response.ok) {
    throw new MarketDataError(`Fournisseur de données en erreur HTTP ${response.status}.`, response.status === 429 ? 429 : 502);
  }
  return parseTimeSeries(await response.json());
}

/**
 * Small TTL cache so that several browser tabs / refreshes do not burn the provider quota.
 */
export function createCandleCache(ttlMs: number, now: () => number = Date.now) {
  const entries = new Map<string, { expiresAt: number; value: Promise<RawCandle[]> }>();

  return async function cached(key: string, load: () => Promise<RawCandle[]>): Promise<RawCandle[]> {
    const hit = entries.get(key);
    if (hit && hit.expiresAt > now()) return hit.value;

    const value = load();
    entries.set(key, { expiresAt: now() + ttlMs, value });
    try {
      return await value;
    } catch (err) {
      entries.delete(key);
      throw err;
    }
  };
}
