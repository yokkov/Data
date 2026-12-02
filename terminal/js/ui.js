// Rendu DOM des panneaux. Toutes les valeurs passent par textContent (aucune injection HTML).
import { formatClock, formatDuration } from './time.js';
import { surpriseImpact } from './macro.js';

const $ = (id) => document.getElementById(id);
const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '—');
const money = (v) => (Number.isFinite(v)
  ? `${v < 0 ? '-' : ''}$${Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  : '—');

function setText(id, text, cls) {
  const node = $(id);
  node.textContent = text;
  if (cls !== undefined) node.className = cls;
}

export function renderStatusBar({ now, session, modeLabel, isUserData }) {
  setText('ny-clock', `${formatClock(now)} NY`);
  setText('session-badge', session.label, `badge ${session.killzone ? 'badge-green' : ''}`);
  setText('mode-badge', `${modeLabel} / ANALYSE SUR DONNÉES DISPONIBLES`);
  setText('feed-badge', isUserData ? 'RADAR · DONNÉES' : 'RADAR · SIM', 'badge badge-cyan pulse');
}

export function renderMetrics(m, sourceLabel) {
  const tone = (v) => `metric-value ${v > 0 ? 'up' : v < 0 ? 'down' : ''}`;
  setText('m-equity', money(m.equity), tone(m.totalPnl));
  setText('m-session', `${money(m.sessionPnl)} (${fmt(m.sessionPnlPct)}%)`, tone(m.sessionPnl));
  setText('m-winrate', `${fmt(m.winRate, 1)}%`);
  setText('m-pf', m.profitFactor === Infinity ? '∞' : fmt(m.profitFactor), tone(m.profitFactor - 1));
  setText('m-dd', `-${fmt(m.maxDrawdownPct)}%`, 'metric-value down');
  setText('m-source', `${sourceLabel} · ${m.trades} trades`);
}

const STATUS_LABELS = Object.freeze({
  VALIDATED: 'SETUP VALIDATED', SCANNING: 'SCANNING', NFP_LOCK: 'NFP_LOCK', INVALIDATED: 'INVALIDATED',
});

export function renderSetup(a) {
  setText('price', a.ready ? fmt(a.price) : '—');
  const status = a.ready ? a.status : 'SCANNING';
  const label = status === 'WATCHING' ? `WATCHING ${a.score}/6` : STATUS_LABELS[status];
  setText('status-pill', label, `status-pill status-${status}`);
  const p = a.ready ? a.plan : null;
  const dirCls = p ? (p.direction === 'SHORT' ? 'down' : 'up') : '';
  setText('s-dir', p ? (p.direction === 'SHORT' ? '▼ VENTE' : '▲ ACHAT') : '—', `metric-value ${dirCls}`);
  setText('s-entry', p ? `${fmt(p.zoneBottom)}–${fmt(p.zoneTop)}` : '—');
  setText('s-sl', p ? fmt(p.stop) : '—');
  setText('s-tp1', p ? fmt(p.tp1) : '—');
  setText('s-tp2', p ? `${fmt(p.tp2)} ${p.tp2Label}` : '—');
  setText('s-rr', p ? `1:${fmt(p.rr2, 1)}` : '—');
  setText('atr', a.ready ? fmt(a.atr) : '—');
}

function checkItem(c) {
  const li = document.createElement('li');
  li.className = `check ${c.ok ? 'ok' : 'ko'}`;
  const mark = document.createElement('span');
  mark.className = 'check-mark';
  mark.textContent = c.ok ? '[✓]' : '[✗]';
  const body = document.createElement('span');
  body.textContent = c.label;
  const detail = document.createElement('span');
  detail.className = 'check-detail';
  detail.textContent = c.detail;
  body.append(detail);
  li.append(mark, body);
  return li;
}

export function renderChecklist(a) {
  $('checklist').replaceChildren(...(a.ready ? a.checklist : []).map(checkItem));
  const score = a.ready ? a.score : 0;
  setText('score', `${score}/6`, `score ${score >= 5 ? 'up' : score <= 2 ? 'down' : ''}`);
  $('score-bar').style.width = `${(score / 6) * 100}%`;
}

function renderEventList(now, events) {
  const upcoming = events.filter((e) => e.t > now).slice(0, 5);
  $('event-list').replaceChildren(...upcoming.map((e) => {
    const li = document.createElement('li');
    const a = document.createElement('span');
    const when = new Date(e.t).toLocaleString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    a.textContent = `${e.type} · ${when}`;
    const b = document.createElement('span');
    b.textContent = e.source.startsWith('ESTIMATION') ? 'estimé' : e.source;
    li.append(a, b);
    return li;
  }));
}

function lockMessage(lock) {
  const phase = lock.phase === 'PRE' ? 'pré-annonce' : 'post-annonce';
  return `NFP_LOCK / VOLATILITÉ EXTRÊME — ${lock.event.label} · ${phase} · levée dans ${formatDuration(lock.releaseIn)}. `
    + 'Exécution auto bloquée : spreads élargis, mèches bidirectionnelles. '
    + 'Attendre la clôture M15 post-annonce et un nouveau FVG directionnel.';
}

export function renderMacro({ now, lock, next, events, intermarket }) {
  const banner = $('lock-banner');
  banner.hidden = !lock.locked;
  if (lock.locked) banner.textContent = lockMessage(lock);
  setText('next-label', next ? `Prochaine publication · ${next.label}` : 'Aucune publication programmée');
  setText('countdown', next ? (next.t > now ? formatDuration(next.t - now) : 'PUBLIÉ') : '—');
  setText('next-meta', next ? `${new Date(next.t).toLocaleString('fr-FR')} · source ${next.source}` : '—');
  setText('ev-prev', fmt(next?.previous));
  setText('ev-cons', fmt(next?.consensus));
  setText('ev-act', fmt(next?.actual));
  const impact = next ? surpriseImpact(next) : null;
  const cls = impact?.bias === 'HAUSSIER' ? 'badge badge-green' : impact?.bias === 'BAISSIER' ? 'badge badge-red' : 'badge';
  setText('impact-badge', impact ? `XAU ${impact.bias}` : '—', cls);
  const verdictCls = intermarket.verdict === 'CONFLUENCE' ? 'up' : intermarket.verdict === 'DIVERGENCE' ? 'down' : 'dim';
  setText('intermarket', `Corrélation DXY/US10Y vs setup : ${intermarket.verdict}`, `mono ${verdictCls}`);
  renderEventList(now, events);
}

export function renderRisk(result, plan, error) {
  setText('r-error', error ?? '');
  if (!result) {
    ['r-lots', 'r-amount', 'r-gain'].forEach((id) => setText(id, '—'));
    return;
  }
  setText('r-lots', result.belowMinimum ? '< 0.01' : result.lots.toFixed(2), result.belowMinimum ? 'lots down' : 'lots');
  setText('r-amount', `${money(result.effectiveRisk)} · $${fmt(result.valuePerDollar, 0)}/pt`);
  const gain = (tp) => Math.abs(tp - plan.entry) * result.valuePerDollar;
  setText('r-gain', plan ? `${money(gain(plan.tp1))} / ${money(gain(plan.tp2))}` : '—');
}

export function renderReport(text, now) {
  setText('report', text);
  setText('report-time', `${formatClock(now)} NY`);
}
