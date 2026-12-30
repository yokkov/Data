import React from 'react';
import { Big, C, DISPLAY, hash, Header, Phone, ramp, usePop, useTime } from '../lib';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'semaine' }>;
type Mine = 'fier' | 'inquiet' | 'aie' | 'noyade' | 'mort' | 'content';

/** Chaque fissure : tracé et jour où elle apparaît (0 = lundi). */
const FISSURES: Array<[string, number]> = [
  ['M300 96 L262 122 L244 168', 0], ['M262 122 L226 116', 0], ['M280 109 L272 160', 0],
  ['M244 168 L196 250 L148 306 L92 420 L0 520', 1], ['M196 250 L108 214 L0 236', 1], ['M148 306 L220 372 L300 390', 1],
  ['M92 420 L150 500 L138 620', 2], ['M108 214 L88 110 L120 0', 2], ['M220 372 L206 470 L262 620', 2],
  ['M150 500 L206 470 L300 512', 3], ['M108 214 L148 306', 3], ['M0 360 L92 420', 3], ['M226 116 L206 30 L230 0', 3],
];

const Visage: React.FC<{ mine: Mine }> = ({ mine }) => {
  const t = useTime();
  const blink = t % 2.2 > 2.08 ? 0.1 : 1;
  const wide = mine === 'aie' || mine === 'noyade';
  return (
    <g stroke="#fff" strokeLinecap="round" fill="none">
      {[95, 205].map((x) => {
        if (mine === 'mort') return <path key={x} d={`M${x - 22} 238 l44 44 M${x + 22} 238 l-44 44`} strokeWidth="14" stroke="#6c7796" />;
        if (mine === 'fier') return <g key={x} stroke="none"><ellipse cx={x} cy="258" rx="28" ry={24 * blink} fill="#fff" /><circle cx={x + 8} cy="262" r={14 * blink} fill="#0b0b14" /><rect x={x - 32} y="226" width="64" height="20" rx="10" fill="#4b6bff" /></g>;
        return <g key={x} stroke="none"><ellipse cx={x} cy="255" rx={wide ? 35 : 28} ry={(wide ? 42 : 34) * blink} fill="#fff" /><circle cx={x + (mine === 'inquiet' ? 9 : 0)} cy={mine === 'inquiet' ? 242 : 257} r={(wide ? 11 : 16) * blink} fill="#0b0b14" /></g>;
      })}
      {mine === 'fier' ? <path d="M112 352 Q160 388 208 336" strokeWidth="15" /> : null}
      {mine === 'inquiet' ? <path d="M104 366 q23 -24 46 0 t46 0" strokeWidth="14" /> : null}
      {wide ? <ellipse cx="150" cy="368" rx={28 + 4 * Math.sin(t * 20)} ry="38" fill="#0b0b14" stroke="none" /> : null}
      {mine === 'mort' ? <path d="M108 372 h84" strokeWidth="14" stroke="#6c7796" /> : null}
      {mine === 'content' ? <path d="M95 335 Q150 402 205 335" strokeWidth="15" /> : null}
    </g>
  );
};

/** Téléphone dont l'écran se dégrade jour après jour ; `eau` = niveau 0→1. */
const Tel: React.FC<{ jours: number[]; mine: Mine; eau?: number; glow: string }> = ({ jours, mine, eau = 0, glow }) => {
  const t = useTime();
  const y = 620 - 470 * eau;
  const wave = Array.from({ length: 13 }, (_, i) => `L${i * 25} ${(y + 11 * Math.sin(i * 0.9 + t * 6)).toFixed(1)}`).join(' ');
  return (
    <Phone width={420} glow={glow}>
      <div style={{ position: 'absolute', inset: 0, background: mine === 'mort' ? '#04050a' : mine === 'content' ? 'linear-gradient(160deg,#30d158,#2e8bff)' : 'linear-gradient(160deg,#2e8bff,#6a4dff 70%,#ff8a5c)' }} />
      <svg viewBox="0 0 300 620" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <Visage mine={mine} />
        {eau > 0 ? <path d={`M0 640 L0 ${y} ${wave} L300 640 Z`} fill="#1fa8ff" opacity="0.72" /> : null}
        {eau > 0 ? [0, 1, 2, 3, 4].map((i) => { const u = (t * 0.6 + i / 5) % 1; return <circle key={i} cx={40 + 52 * i} cy={620 - (620 - y) * u} r={6 + 3 * (i % 3)} fill="#fff" opacity={0.7 * (1 - u)} />; }) : null}
        {FISSURES.map(([d, jour]) => {
          const p = ramp(t, jours[jour], 0.45);
          return p > 0 ? <g key={d} fill="none" strokeLinejoin="round" strokeDasharray="760" strokeDashoffset={760 * (1 - p)}><path d={d} stroke="#0007" strokeWidth="11" /><path d={d} stroke={mine === 'mort' ? '#9aa6c6' : '#fff'} strokeWidth={jour === 0 ? 6 : 5} /></g> : null;
        })}
      </svg>
    </Phone>
  );
};

const JOURS = ['LUNDI', 'MARDI', 'MERCREDI', 'JEUDI', 'VENDREDI'];

/** Éphéméride : la feuille du jour se décolle et laisse place à la suivante. */
const Calendrier: React.FC<{ jours: number[]; jour: number }> = ({ jours, jour }) => {
  const t = useTime();
  const u = jour > 0 ? ramp(t, jours[jour] - 0.08, 0.45) : 1;
  const p = usePop(jours[jour] - 0.05, 9);
  const feuille = (n: number): React.ReactNode => (
    <div style={{ position: 'absolute', inset: 0, borderRadius: 34, overflow: 'hidden', background: '#fff', boxShadow: '0 24px 50px #0009', fontFamily: DISPLAY, fontWeight: 900, textAlign: 'center' }}>
      <div style={{ height: 74, background: n === 4 ? '#5b6480' : C.red }} /><div style={{ color: n === 4 ? C.red : C.dark, fontSize: n === 2 || n === 4 ? 62 : 78, lineHeight: '146px', letterSpacing: -2 }}>{JOURS[n]}</div>
    </div>
  );
  return (
    <div style={{ position: 'absolute', left: 76, top: 560, width: 350, height: 220, transform: `scale(${0.92 + 0.08 * p}) rotate(-6deg)`, zIndex: 3 }}>
      {feuille(jour)}
      {u < 1 && jour > 0 ? <div style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', transform: `translate(${-420 * u}px, ${260 * u * u}px) rotate(${-55 * u}deg)`, opacity: 1 - u * 0.4 }}>{feuille(jour - 1)}</div> : null}
      {[90, 260].map((x) => <div key={x} style={{ position: 'absolute', left: x - 11, top: -26, width: 22, height: 62, borderRadius: 11, background: 'linear-gradient(90deg,#8a93a8,#f3f6ff,#8a93a8)' }} />)}
    </div>
  );
};

const Chrono: React.FC<{ at: number }> = ({ at }) => {
  const t = useTime();
  const p = usePop(at, 10);
  const u = ramp(t, at, 1);
  return (
    <div style={{ position: 'absolute', left: 625, top: 1030, width: 350, height: 350, transform: `scale(${p}) rotate(5deg)` }}>
      <svg viewBox="0 0 370 370" width="350" height="350"><circle cx="185" cy="185" r="172" fill={C.dark} /><circle cx="185" cy="185" r="150" fill="none" stroke="#2A3560" strokeWidth="24" /><circle cx="185" cy="185" r="150" fill="none" stroke={C.yellow} strokeWidth="24" strokeLinecap="round" strokeDasharray="943" strokeDashoffset={943 * (1 - u)} transform="rotate(-90 185 185)" /></svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: DISPLAY, fontWeight: 900, color: '#fff', lineHeight: 0.95 }}><div style={{ fontSize: 134 }}>{Math.round(30 * u)}</div><div style={{ fontSize: 54, color: C.yellow }}>MIN</div></div>
    </div>
  );
};

/** « C'est juste une petite fissure » : la semaine où tout empire, puis l'écran neuf. */
export const Semaine: React.FC<Props> = ({ titles, jours, cues }) => {
  const t = useTime();
  const { coupe, pluie, eau, attends, change, chrono } = cues;
  const title = [...titles].reverse().find((x) => t >= x.at - 0.05) ?? titles[0];
  const jour = jours.reduce((n, at, i) => (t >= at ? i : n), 0);
  const neuf = t >= change;
  const stop = t >= attends && !neuf;
  const from = neuf ? change : stop ? attends : jours[jour];
  const pop = usePop(jour === 0 ? -0.4 : from, 12);
  const choc = t - from < 0.35 && jour > 0 && !neuf ? Math.sin((t - from) * 60) * 14 * (1 - (t - from) / 0.35) : 0;
  const mine: Mine = neuf ? 'content' : jour === 0 ? 'fier' : jour === 1 ? 'inquiet' : jour === 2 ? (t >= coupe ? 'aie' : 'inquiet') : jour === 3 ? (t >= eau ? 'noyade' : 'inquiet') : 'mort';
  const teinte = neuf ? C.green : ['#2e8bff', '#ff9d42', '#ff5a4f', '#1f9bff', '#8b1020'][jour];
  const rain = jour === 3 ? ramp(t, pluie - 0.25, 0.4) : 0;
  const glisse = ramp(t, coupe - 0.75, 0.75);
  const aie = usePop(coupe, 8);
  const loupe = usePop(0.35, 11);
  const croix = usePop(attends + 0.3, 9);
  const sort = ramp(t, change, 0.6);
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 55%, ${teinte}80, transparent 64%)` }} />
      <div style={{ position: 'absolute', left: 365 + choc, top: 590, transformOrigin: '50% 50%', transform: `scale(${0.88 + 0.12 * pop}) translateY(${Math.sin(t * 2.5) * 7}px) rotate(${jour === 4 && !neuf ? 5 : Math.sin(t * 1.8) * 2}deg)` }}>
        <Tel jours={neuf ? jours.map(() => 1e6) : jours} mine={mine} eau={jour === 3 ? 0.78 * ramp(t, eau, 1.1) : 0} glow={teinte} />
      </div>
      {neuf && sort < 1 ? <div style={{ position: 'absolute', left: 365 - 1050 * sort, top: 590 + 130 * sort, transform: `rotate(${-30 * sort}deg)` }}><Tel jours={jours} mine="mort" glow="#8b1020" /></div> : null}
      {jour === 0 ? (
        <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}><g transform={`translate(${735 + Math.sin(t * 3) * 8} ${735 + Math.cos(t * 2.4) * 8}) scale(${loupe})`}><path d="M84 84 L170 170" stroke={C.dark} strokeWidth="44" strokeLinecap="round" /><path d="M84 84 L170 170" stroke={C.yellow} strokeWidth="28" strokeLinecap="round" /><circle r="112" fill="#ffffff22" stroke={C.yellow} strokeWidth="20" /></g></svg>
      ) : null}
      {jour === 2 ? (
        <>
          <div style={{ position: 'absolute', left: 560 + 110 * glisse, top: 1190 - 210 * glisse + 60 * aie, fontSize: 230, lineHeight: 1, transform: `rotate(${-18 + 30 * aie}deg)`, filter: 'drop-shadow(0 20px 20px #0009)' }}>👆</div>
          {t >= coupe ? <><div style={{ position: 'absolute', left: 700, top: 1010, fontSize: 110, lineHeight: 1, transform: `scale(${aie}) rotate(-20deg)` }}>🩹</div><div style={{ position: 'absolute', left: 90, top: 1080, padding: '10px 36px 18px', borderRadius: 34, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontWeight: 900, fontSize: 120, letterSpacing: -4, transform: `scale(${aie}) rotate(-9deg)`, boxShadow: '0 24px 50px #0009' }}>AÏE !</div></> : null}
        </>
      ) : null}
      {rain > 0 ? (
        <svg width="1080" height="1500" style={{ position: 'absolute', inset: 0, opacity: rain }}>
          {Array.from({ length: 60 }, (_, i) => { const u = (t * (1.3 + 0.5 * hash(i, 4)) + hash(i)) % 1; const x = 1120 * hash(i, 2) - 60 * u; const y = 540 + 920 * u; return <path key={i} d={`M${x} ${y} l-9 48`} stroke="#9fdcff" strokeWidth="7" strokeLinecap="round" opacity={0.75 * Math.sin(Math.PI * u)} />; })}
        </svg>
      ) : null}
      {neuf ? null : <Calendrier jours={jours} jour={jour} />}
      {stop ? <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, zIndex: 4 }}><g transform={`translate(251 690) rotate(-6) scale(${croix})`} stroke={C.red} strokeWidth="34" strokeLinecap="round"><path d="M-140 -80 L140 90 M140 -80 L-140 90" /></g></svg> : null}
      {t >= chrono ? <Chrono at={chrono} /> : null}
      {neuf ? [0, 1, 2, 3, 4].map((i) => { const s = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.7); return <svg key={i} width="90" height="90" viewBox="-45 -45 90 90" style={{ position: 'absolute', left: [230, 820, 190, 850, 250][i], top: [640, 600, 980, 860, 1290][i], opacity: ramp(t, change + 0.3, 0.3), transform: `scale(${0.5 + 0.6 * s})` }}><path d="M0 -42 Q6 -6 42 0 Q6 6 0 42 Q-6 6 -42 0 Q-6 -6 0 -42 Z" fill="#fff" /></svg>; }) : null}
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: jour > 0 ? 0.35 * (1 - ramp(t, from, 0.2)) : 0 }} />
      <Header>
        <Big key={`a${title.at}`} at={title.at - 0.1} size={112}>{title.top}</Big>
        <Big key={`b${title.at}`} at={title.at + 0.08} size={132} color={neuf ? C.green : jour === 4 ? '#ff5a62' : C.yellow}>{title.accent}</Big>
      </Header>
    </>
  );
};
