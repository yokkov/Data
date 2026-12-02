/*
 * Official US macro calendar for the XAU/USD radar and the backtest.
 * Release dates copied on 2026-12-02 from:
 *   - BLS Employment Situation (NFP) and CPI: bls.gov/bls/news-release/{empsit,cpi}.htm (past)
 *     and bls.gov/schedule/news_release/{empsit,cpi}.htm (scheduled through Dec. 2027). 08:30 ET.
 *   - FOMC: federalreserve.gov/monetarypolicy/fomccalendars.htm. Decision at 14:00 ET on the last meeting day.
 * Past dates include the 2025 shutdown delays (NFP 20 Nov. and 16 Dec. 2025, CPI 24 Oct. and 18 Dec. 2025).
 * Future dates are tentative until each agency confirms them; refresh this file when the calendars change.
 */
(function (root) {
  'use strict';

  const CALENDAR_CHECKED = '2026-12-02';

  const NFP_DATES = [
    '2024-01-05', '2024-02-02', '2024-03-08', '2024-04-05', '2024-05-03', '2024-06-07', '2024-07-05', '2024-08-02',
    '2024-09-06', '2024-10-04', '2024-11-01', '2024-12-06',
    '2025-01-10', '2025-02-07', '2025-03-07', '2025-04-04', '2025-05-02', '2025-06-06', '2025-07-03', '2025-08-01',
    '2025-09-05', '2025-11-20', '2025-12-16',
    '2026-01-09', '2026-02-11', '2026-03-06', '2026-04-03', '2026-05-08', '2026-06-05', '2026-07-02', '2026-08-07',
    '2026-09-04', '2026-10-02', '2026-11-06', '2026-12-04',
    '2027-01-08', '2027-02-05', '2027-03-05', '2027-04-02', '2027-05-07', '2027-06-04', '2027-07-02', '2027-08-06',
    '2027-09-03', '2027-10-08', '2027-11-05', '2027-12-03',
  ];

  const CPI_DATES = [
    '2024-01-11', '2024-02-13', '2024-03-12', '2024-04-10', '2024-05-15', '2024-06-12', '2024-07-11', '2024-08-14',
    '2024-09-11', '2024-10-10', '2024-11-13', '2024-12-11',
    '2025-01-15', '2025-02-12', '2025-03-12', '2025-04-10', '2025-05-13', '2025-06-11', '2025-07-15', '2025-08-12',
    '2025-09-11', '2025-10-24', '2025-12-18',
    '2026-01-13', '2026-02-13', '2026-03-11', '2026-04-10', '2026-05-12', '2026-06-10', '2026-07-14', '2026-08-12',
    '2026-09-11', '2026-10-14', '2026-11-10', '2026-12-10',
    '2027-01-13', '2027-02-11', '2027-03-10', '2027-04-13', '2027-05-12', '2027-06-10', '2027-07-14', '2027-08-11',
    '2027-09-14', '2027-10-14', '2027-11-10', '2027-12-10',
  ];

  // Last day of each scheduled meeting (decision day).
  const FOMC_DATES = [
    '2024-01-31', '2024-03-20', '2024-05-01', '2024-06-12', '2024-07-31', '2024-09-18', '2024-11-07', '2024-12-18',
    '2025-01-29', '2025-03-19', '2025-05-07', '2025-06-18', '2025-07-30', '2025-09-17', '2025-10-29', '2025-12-10',
    '2026-01-28', '2026-03-18', '2026-04-29', '2026-06-17', '2026-07-29', '2026-09-16', '2026-10-28', '2026-12-09',
    '2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-10-27', '2027-11-17',
  ];

  const MONTHS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  /** n-th Sunday (1-based) of a month, as a UTC day number. */
  function nthSunday(year, month, n) {
    const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
    return 1 + ((7 - first) % 7) + (n - 1) * 7;
  }

  /** US Eastern offset from UTC in hours on a calendar date: 4 in daylight time, otherwise 5. */
  function easternOffsetHours(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const start = Date.UTC(y, 2, nthSunday(y, 2, 2));
    const end = Date.UTC(y, 10, nthSunday(y, 10, 1));
    const day = Date.UTC(y, m - 1, d);
    return day >= start && day < end ? 4 : 5;
  }

  /** 'YYYY-MM-DD' + Eastern wall-clock time → ISO UTC string. */
  function easternToUtc(dateStr, hour, minute) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, hour + easternOffsetHours(dateStr), minute)).toISOString();
  }

  /** Reference month of an NFP/CPI release: the month before the release (BLS convention), as 'YYYY-MM'. */
  function referenceMonth(dateStr) {
    const [y, m] = dateStr.split('-').map(Number);
    const ref = new Date(Date.UTC(y, m - 2, 1));
    // Shutdown-delayed releases kept their usual reference month.
    const delayed = { '2025-11-20': '2025-09', '2025-12-16': '2025-11', '2025-10-24': '2025-09', '2025-12-18': '2025-11' };
    return delayed[dateStr] || ref.toISOString().slice(0, 7);
  }

  function monthLabel(ym) {
    const [y, m] = ym.split('-').map(Number);
    return MONTHS_FR[m - 1] + ' ' + y;
  }

  function event(kind, dateStr) {
    const base = { impact: 'HIGH', kind, previous: null, consensus: null, actual: null };
    if (kind === 'FOMC') {
      return Object.assign(base, { id: 'FOMC-' + dateStr, name: 'FOMC — Décision de taux', time: easternToUtc(dateStr, 14, 0), unit: '' });
    }
    const ref = referenceMonth(dateStr);
    const name = kind === 'NFP' ? 'NFP — Employment Situation (' + monthLabel(ref) + ')' : 'CPI — Inflation US (' + monthLabel(ref) + ')';
    return Object.assign(base, { id: kind + '-' + ref, name, time: easternToUtc(dateStr, 8, 30), refMonth: ref, unit: kind === 'NFP' ? 'K' : '%' });
  }

  /** Every calendar event, oldest first. */
  function allEvents() {
    return NFP_DATES.map((d) => event('NFP', d))
      .concat(CPI_DATES.map((d) => event('CPI', d)))
      .concat(FOMC_DATES.map((d) => event('FOMC', d)))
      .sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  }

  /** Last scheduled event time (ms): past it, the calendar file needs refreshing. */
  function coverageEnd() {
    const all = allEvents();
    return Date.parse(all[all.length - 1].time);
  }

  const api = { CALENDAR_CHECKED, easternOffsetHours, easternToUtc, referenceMonth, allEvents, coverageEnd };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XauCalendar = api;
})(typeof window !== 'undefined' ? window : globalThis);
