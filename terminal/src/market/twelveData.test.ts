import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MarketDataError,
  buildTimeSeriesUrl,
  createCandleCache,
  fetchXauCandles,
  higherTimeframeOf,
  isChartTimeframe,
  parseTimeSeries,
  type FetchLike,
} from './twelveData';

const OK_PAYLOAD = {
  meta: { symbol: 'XAU/USD', interval: '15min' },
  status: 'ok',
  values: [
    { datetime: '2026-12-02 10:15:00', open: '4210.5', high: '4215.0', low: '4208.1', close: '4212.3' },
    { datetime: '2026-12-02 10:00:00', open: '4205.0', high: '4211.2', low: '4204.4', close: '4210.5' },
  ],
};

function fakeFetch(body: unknown, init: { ok?: boolean; status?: number } = {}): FetchLike & { urls: string[] } {
  const urls: string[] = [];
  const fn = (async (url: string) => {
    urls.push(url);
    return { ok: init.ok ?? true, status: init.status ?? 200, json: async () => body };
  }) as FetchLike & { urls: string[] };
  fn.urls = urls;
  return fn;
}

test('parseTimeSeries converts provider rows to ascending numeric UTC candles', () => {
  const candles = parseTimeSeries(OK_PAYLOAD);

  assert.equal(candles.length, 2);
  assert.deepEqual(candles[0], {
    time: Date.UTC(2026, 11, 2, 10, 0, 0) / 1000,
    open: 4205,
    high: 4211.2,
    low: 4204.4,
    close: 4210.5,
    volume: 0,
  });
  assert.ok(candles[0].time < candles[1].time);
});

test('parseTimeSeries rejects provider errors, empty series and incoherent OHLC', () => {
  assert.throws(() => parseTimeSeries({ status: 'error', code: 401, message: 'bad key' }), MarketDataError);
  assert.throws(() => parseTimeSeries({ status: 'ok', values: [] }), /Aucune bougie/);
  assert.throws(() => parseTimeSeries(null), MarketDataError);
  assert.throws(
    () =>
      parseTimeSeries({
        status: 'ok',
        values: [{ datetime: '2026-12-02 10:00:00', open: '10', high: '5', low: '4', close: '9' }],
      }),
    /incohérente/
  );
  assert.throws(
    () => parseTimeSeries({ status: 'ok', values: [{ datetime: 'yesterday', open: '1', high: '1', low: '1', close: '1' }] }),
    /mal formée/
  );
});

test('parseTimeSeries maps rate limiting (429) to a 429 error status', () => {
  try {
    parseTimeSeries({ status: 'error', code: 429, message: 'too many' });
    assert.fail('should throw');
  } catch (err) {
    assert.ok(err instanceof MarketDataError);
    assert.equal(err.httpStatus, 429);
  }
});

test('buildTimeSeriesUrl requests XAU/USD in UTC ascending with the mapped interval', () => {
  const url = new URL(buildTimeSeriesUrl('H4', 'k', 150));
  assert.equal(url.searchParams.get('symbol'), 'XAU/USD');
  assert.equal(url.searchParams.get('interval'), '4h');
  assert.equal(url.searchParams.get('outputsize'), '150');
  assert.equal(url.searchParams.get('timezone'), 'UTC');
});

test('fetchXauCandles surfaces HTTP and network failures as MarketDataError', async () => {
  const candles = await fetchXauCandles('M15', 'k', fakeFetch(OK_PAYLOAD));
  assert.equal(candles.length, 2);

  await assert.rejects(fetchXauCandles('M15', 'k', fakeFetch({}, { ok: false, status: 500 })), MarketDataError);
  const failing: FetchLike = async () => {
    throw new Error('ECONNRESET');
  };
  await assert.rejects(fetchXauCandles('M15', 'k', failing), /injoignable/);
});

test('timeframe helpers validate input and map to the higher timeframe', () => {
  assert.equal(isChartTimeframe('M15'), true);
  assert.equal(isChartTimeframe('D1'), false);
  assert.equal(isChartTimeframe('../etc'), false);
  assert.equal(higherTimeframeOf('M5'), 'H1');
  assert.equal(higherTimeframeOf('M15'), 'H4');
  assert.equal(higherTimeframeOf('H4'), 'D1');
});

test('createCandleCache reuses a value within TTL, reloads after expiry and never caches failures', async () => {
  let clock = 0;
  const cache = createCandleCache(1000, () => clock);
  let loads = 0;
  const load = async () => {
    loads += 1;
    return [];
  };

  await cache('M15', load);
  await cache('M15', load);
  assert.equal(loads, 1);

  clock = 1500;
  await cache('M15', load);
  assert.equal(loads, 2);

  await assert.rejects(cache('H1', async () => Promise.reject(new Error('boom'))));
  await cache('H1', load);
  assert.equal(loads, 3);
});
