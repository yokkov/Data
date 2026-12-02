// Rapport d'analyse au format imposé : Contexte Macro & Session / Lecture Institutionnelle / Plan d'Exécution.
import { formatDuration } from './time.js';
import { surpriseImpact } from './macro.js';

const f = (v) => (Number.isFinite(v) ? v.toFixed(2) : '—');

function macroSection(a, next, now, mode) {
  const lines = [`Mode données : ${mode}`, `Session : ${a.session.label}`];
  if (a.lock.locked) {
    lines.push(`⚠ NFP_LOCK / VOLATILITÉ EXTRÊME — ${a.lock.event.label} (${a.lock.phase === 'PRE' ? 'pré-annonce' : 'post-annonce'}), levée dans ${formatDuration(a.lock.releaseIn)}`);
    lines.push('Spreads élargis, mèches bidirectionnelles : attendre la clôture M15 post-annonce et un nouveau FVG directionnel.');
  } else if (next) {
    lines.push(`Prochaine publication : ${next.label} dans ${formatDuration(next.t - now)}`);
  }
  if (next) {
    const impact = surpriseImpact(next);
    lines.push(`Précédent ${f(next.previous)} | Consensus ${f(next.consensus)} | Réel ${f(next.actual)} → Impact XAU : ${impact.bias}`);
  }
  lines.push(`DXY : ${a.intermarket.dxy} | US10Y : ${a.intermarket.us10y} | Corrélation : ${a.intermarket.verdict}`);
  return lines;
}

function structureSection(a) {
  if (!a.sweep) return ['Aucune prise de liquidité confirmée — moteur en scan, pas de biais d\'exécution.'];
  const lines = [`Liquidité balayée : ${a.sweep.side} ${a.sweep.pool.label} @ ${f(a.sweep.pool.price)} (extrême ${f(a.sweep.extreme)})`];
  lines.push(a.mss ? `Structure : ${a.mss.type} @ ${f(a.mss.level)}${a.mss.displacement ? ' avec déplacement impulsif' : ' — déplacement insuffisant'}` : 'Structure : pas encore de MSS/CHoCH — retournement non validé.');
  if (a.fvg) lines.push(`FVG : ${f(a.fvg.bottom)} – ${f(a.fvg.top)}`);
  if (a.ob) lines.push(`Order Block : ${f(a.ob.bottom)} – ${f(a.ob.top)}`);
  if (a.range) lines.push(`Range actif : ${f(a.range.low)} – ${f(a.range.high)} | EQ 50% ${f(a.range.eq)}`);
  lines.push(`Biais HTF : ${a.bias.bias} (${a.bias.detail}) | Score confluence ${a.score}/${a.maxScore}`);
  return lines;
}

function planSection(a) {
  if (a.status === 'NFP_LOCK') return ['Exécution suspendue (NFP_LOCK).'];
  if (!a.plan) return ['Pas de plan : conditions SMC incomplètes.'];
  const p = a.plan;
  const lines = [
    `Direction : ${p.direction === 'SHORT' ? 'VENTE' : 'ACHAT'} — statut ${a.status}`,
    `Zone d'entrée : ${f(p.zoneBottom)} – ${f(p.zoneTop)} (limite ${f(p.entry)})`,
    `Stop Loss (invalidation) : ${f(p.stop)}`,
    `TP1 (liquidité interne) : ${f(p.tp1)} — R:R 1:${p.rr1.toFixed(1)}`,
    `TP2 (liquidité externe ${p.tp2Label}) : ${f(p.tp2)} — R:R 1:${p.rr2.toFixed(1)}`,
  ];
  if (a.priceState === 'NO_CHASE') lines.push('Prix sorti de la zone : NO CHASING — attendre un retracement.');
  return lines;
}

export function buildReport(a, { next, now, mode }) {
  if (!a.ready) return `Analyse indisponible : ${a.reason}`;
  return [
    '1. CONTEXTE MACRO & SESSION', ...macroSection(a, next, now, mode).map((l) => `   ${l}`), '',
    '2. LECTURE INSTITUTIONNELLE', ...structureSection(a).map((l) => `   ${l}`), '',
    '3. PLAN D\'EXÉCUTION XAU/USD', ...planSection(a).map((l) => `   ${l}`), '',
    'Outil d\'aide à la décision et de simulation quantitative — ne constitue pas un conseil en investissement.',
  ].join('\n');
}
