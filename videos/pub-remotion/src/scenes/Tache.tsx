import React from 'react';
import { Big, C, DISPLAY, hash, Header, Phone, ramp, usePop, useTime } from '../lib';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'tache' }>;
const W = 480; // largeur du téléphone
const VW = 451; // écran visible
const VH = 940;
const APPS: Array<[string, string]> = [['📷', '#5b6cff'], ['🎵', '#ff4f7b'], ['🗺️', '#35c46a'], ['💬', '#30d158'], ['☀️', '#38a8ff'], ['🎮', '#8a4dff'], ['📅', '#ff9d42'], ['❤️', '#ffffff'], ['🛒', '#ffd60a'], ['📺', '#ff3b46'], ['📚', '#c98a4b'], ['✈️', '#2e8bff']];
const appXY = (i: number): [number, number] => [70 + (i % 3) * 156, 190 + Math.floor(i / 3) * 165];

/** Contour vivant de la tache. */
const blobPath = (r: number, t: number): string => {
  const n = 56;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.09 * Math.sin(3 * a + t * 2.1) + 0.07 * Math.sin(5 * a - t * 2.9) + 0.045 * Math.sin(8 * a + t * 3.7);
    return `${(Math.cos(a) * r * k).toFixed(1)} ${(Math.sin(a) * r * k).toFixed(1)}`;
  });
  return `M${pts.join('L')}Z`;
};

type Humeur = 'sage' | 'mange' | 'rit' | 'peur';
const Monstre: React.FC<{ x: number; y: number; r: number; mood: Humeur; look?: [number, number] }> = ({ x, y, r, mood, look = [0, 0] }) => {
  const t = useTime();
  const s = r / 100;
  const chomp = mood === 'mange' ? 0.35 + 0.65 * Math.abs(Math.sin(t * 9)) : mood === 'rit' ? 0.55 + 0.2 * Math.sin(t * 22) : mood === 'peur' ? 0.35 : 0.12;
  const blink = t % 2.1 > 2 ? 0.1 : 1;
  const big = mood === 'peur' ? 1.35 : 1;
  return (
    <g transform={`translate(${x} ${y + (mood === 'rit' ? Math.sin(t * 22) * 5 * s : 0)})`}>
      <path d={blobPath(r * 1.16, t)} fill="#7b2cff" opacity="0.55" /><path d={blobPath(r * 1.07, t)} fill="#35106b" /><path d={blobPath(r, t)} fill="#050308" />
      <g transform={`scale(${s})`}>
        {[-32, 32].map((ex) => <g key={ex}><ellipse cx={ex} cy="-24" rx={21 * big} ry={25 * big * blink} fill="#fff" /><circle cx={ex + look[0] * 9} cy={-21 + look[1] * 10} r={(mood === 'peur' ? 6 : 10) * blink} fill="#0b0b14" /></g>)}
        {mood === 'peur' ? null : <path d="M-58 -58 L-18 -46 M58 -58 L18 -46" stroke="#fff" strokeWidth="8" strokeLinecap="round" />}
        <path d={`M-44 18 Q0 ${18 - 14 * chomp} 44 18 Q40 ${24 + 60 * chomp} 0 ${26 + 62 * chomp} Q-40 ${24 + 60 * chomp} -44 18 Z`} fill="#ff3b46" />
        {mood === 'peur' ? null : [-28, -9, 10, 29].map((tx) => <path key={tx} d={`M${tx - 9} ${17 - 5 * chomp} h18 l-9 ${6 + 13 * chomp} Z`} fill="#fff" />)}
      </g>
    </g>
  );
};

/** Écran d'accueil dont les icônes disparaissent quand la tache les atteint. */
const Accueil: React.FC<{ bx: number; by: number; r: number; children?: React.ReactNode }> = ({ bx, by, r, children }) => (
  <svg viewBox={`0 0 ${VW} ${VH}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
    <defs><linearGradient id="fond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5fc3ff" /><stop offset="0.55" stopColor="#6a7dff" /><stop offset="1" stopColor="#ff9ad0" /></linearGradient></defs>
    <rect width={VW} height={VH} fill="url(#fond)" />
    {APPS.map(([icon, color], i) => {
      const [x, y] = appXY(i);
      const d = Math.hypot(x - bx, y - by);
      const k = Math.min(1, Math.max(0, (d - r * 0.75) / 90));
      return <g key={icon} transform={`translate(${bx + (x - bx) * (0.45 + 0.55 * k)} ${by + (y - by) * (0.45 + 0.55 * k)}) rotate(${(1 - k) * 90}) scale(${k})`}><rect x="-52" y="-52" width="104" height="104" rx="27" fill={color} /><text y="22" fontSize="62" textAnchor="middle">{icon}</text></g>;
    })}
    {children}
  </svg>
);

const Chrono: React.FC<{ at: number }> = ({ at }) => {
  const t = useTime();
  const p = usePop(at, 10);
  const u = ramp(t, at, 1.1);
  return (
    <div style={{ position: 'absolute', left: 610, top: 1020, width: 370, height: 370, transform: `scale(${p}) rotate(5deg)` }}>
      <svg viewBox="0 0 370 370" width="370" height="370"><circle cx="185" cy="185" r="172" fill={C.dark} /><circle cx="185" cy="185" r="150" fill="none" stroke="#2A3560" strokeWidth="24" /><circle cx="185" cy="185" r="150" fill="none" stroke={C.yellow} strokeWidth="24" strokeLinecap="round" strokeDasharray="943" strokeDashoffset={943 * (1 - u)} transform="rotate(-90 185 185)" /></svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: DISPLAY, fontWeight: 900, color: '#fff', lineHeight: 0.95 }}><div style={{ fontSize: 140 }}>{Math.round(30 * u)}</div><div style={{ fontSize: 56, color: C.yellow }}>MIN</div></div>
    </div>
  );
};

const Badge: React.FC<{ at: number; text: string }> = ({ at, text }) => {
  const p = usePop(at, 9);
  return <div style={{ position: 'absolute', left: 60, top: 520, padding: '14px 34px 18px', borderRadius: 30, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontWeight: 900, fontSize: text.length > 1 ? 56 : 104, transform: `scale(${p}) rotate(-7deg)`, boxShadow: '0 20px 40px #0009' }}>{text}</div>;
};

/** La tache noire qui grandit : un petit monstre mange l'écran, puis l'écran est remplacé. */
export const Tache: React.FC<Props> = ({ titles, cues }) => {
  const t = useTime();
  const { hier, auj, mange, non, un, appui, interdit, deux, photos, trois, change, chrono } = cues;
  const title = [...titles].reverse().find((x) => t >= x.at - 0.05) ?? titles[0];
  const press = [0, 0.42, 0.84].map((d) => ramp(t, appui + d + 0.12, 0.16));
  const grow = 100 + 12 * Math.sin(t * 2);
  const r0 = grow - 72 * ramp(t, hier, 0.4) + 62 * ramp(t, auj, 0.5) + 130 * ramp(t, mange, 0.75);
  const r1 = 120 + 34 * press.reduce((a, b) => a + b, 0);
  const r2 = 130 + 90 * ramp(t, photos + 0.4, trois - photos - 0.4);
  const r = t < un ? r0 : t < deux ? r1 : t < trois ? r2 : 230;
  const bx = t < un ? 300 - 75 * ramp(t, mange, 0.7) : 225;
  const by = t < un ? 640 - 150 * ramp(t, mange, 0.7) : t < deux ? 540 : t < trois ? 760 : 520;
  const mood: Humeur = t >= change ? 'peur' : t < hier ? 'mange' : t < auj ? 'sage' : t < non ? 'mange' : t < un ? 'rit' : t < deux ? 'rit' : 'mange';
  const intro = usePop(-0.35, 13);
  const k = usePop(t < un ? -9 : t < deux ? un : t < trois ? deux : trois, 14);
  const off = ramp(t, change, 0.6);
  const neuf = t >= change;
  const shake = t < hier || (t >= mange && t < non) ? Math.sin(t * 48) * 5 : 0;
  const ban = usePop(interdit, 10);
  const taps = [0, 1, 2].map((i) => { const u = (t - appui - i * 0.42) / 0.42; return u >= 0 && u < 1 ? Math.sin(u * Math.PI) : 0; });
  const tap = Math.max(...taps);
  const zoom = t < un ? 1 + 0.1 * ramp(t, mange, 0.7) : 1;
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 55%, ${neuf ? C.green : '#7b2cff'}77, transparent 62%)` }} />
      <div style={{ position: 'absolute', left: 300 + shake, top: 540, transformOrigin: '50% 45%', transform: `scale(${(0.75 + 0.25 * intro) * (0.94 + 0.06 * k) * zoom * 0.94}) rotate(${Math.sin(t * 2.4) * 2}deg)` }}>
        <Phone width={W} glow={neuf ? C.green : '#7b2cff'}>
          {neuf ? <Accueil bx={-900} by={0} r={0}><path d={`M${-300 + 1100 * ramp(t, change + 0.45, 0.6)} 0 h120 l-200 ${VH} h-120 Z`} fill="#fff" opacity="0.55" /></Accueil> : <Accueil bx={bx} by={by} r={r}><Monstre x={bx} y={by} r={r} mood={mood} look={t >= un && t < deux ? [0.2, -0.6] : t >= photos ? [0.6, -1] : [Math.sin(t * 3), 0.2]} /></Accueil>}
        </Phone>
      </div>
      {neuf && off < 1 ? (
        <div style={{ position: 'absolute', left: 315 - 900 * off, top: 556 + 120 * off, width: VW * 0.94, height: VH * 0.94, borderRadius: 66, overflow: 'hidden', border: '8px solid #222', transform: `rotate(${-28 * off}deg)`, boxShadow: '0 40px 90px #000' }}><Accueil bx={225} by={520} r={230}><Monstre x={225} y={520} r={230} mood="peur" look={[-1, 0]} /></Accueil></div>
      ) : null}
      {t >= hier && t < non ? <Badge key={t < auj ? 'h' : 'a'} at={t < auj ? hier : auj} text={t < auj ? 'HIER' : "AUJOURD'HUI"} /> : null}
      {t >= un && t < deux ? <><Badge at={un} text="1" /><div style={{ position: 'absolute', left: 560, top: 1090, fontSize: 250, lineHeight: 1, transform: `translate(${(1 - tap) * 60}px, ${(1 - tap) * 90}px) scale(${1.05 - 0.12 * tap})`, filter: 'drop-shadow(0 20px 20px #0009)' }}>👆</div><svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}><g transform={`translate(545 1040) scale(${ban})`} stroke={C.red} strokeWidth="34" fill="none"><circle r="190" /><path d="M-134 -134 L134 134" /></g></svg></> : null}
      {t >= deux && t < trois ? (
        <>
          <Badge at={deux} text="2" />
          {Array.from({ length: 9 }, (_, i) => {
            const u = (t - photos - i * 0.2) / 0.75;
            if (u < 0 || u > 1) return null;
            const e = u * u * (3 - 2 * u);
            return <div key={i} style={{ position: 'absolute', left: 430 + 420 * e + (hash(i) - 0.5) * 220 * (1 - e), top: 1010 - 330 * e - 260 * Math.sin(Math.PI * u) * 0.6, width: 130, height: 130, borderRadius: 18, border: '9px solid #fff', background: ['#ffb454', '#38a8ff', '#35c46a', '#ff4f7b'][i % 4], fontSize: 78, lineHeight: '128px', textAlign: 'center', transform: `rotate(${(hash(i, 2) - 0.5) * 70}deg) scale(${1 - 0.55 * e})`, boxShadow: '0 16px 30px #0008' }}>{['🏖️', '🎂', '🐶', '👶'][i % 4]}</div>;
          })}
          <div style={{ position: 'absolute', left: 700, top: 570, fontSize: 250, lineHeight: 1, transform: `scale(${1 + 0.06 * Math.sin(t * 14)})`, filter: 'drop-shadow(0 24px 30px #0008)' }}>☁️</div>
        </>
      ) : null}
      {t >= trois && t < change + 0.3 ? <Badge at={trois} text="3" /> : null}
      {t >= chrono ? <Chrono at={chrono} /> : null}
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: neuf ? 0.6 * (1 - ramp(t, change, 0.25)) : 0 }} />
      <Header>
        <Big key={`a${title.at}`} at={title.at - 0.1} size={112}>{title.top}</Big>
        <Big key={`b${title.at}`} at={title.at + 0.08} size={132} color={neuf ? C.green : C.yellow}>{title.accent}</Big>
      </Header>
    </>
  );
};
