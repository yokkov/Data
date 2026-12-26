import React from 'react';
import { Big, C, DISPLAY, hash, Header, Phone, ramp, usePop, useTime } from '../lib';
import { Mood, Perso } from '../Perso';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'allo' }>;
type Bulle = { at: number; text: string; x: number; y: number; size: number };

const Bubble: React.FC<Bulle> = ({ at, text, x, y, size }) => {
  const t = useTime();
  const p = usePop(at, 9);
  const left = x < 540;
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(${(left ? -6 : 6) + Math.sin(t * 9 + x) * 1.5}deg) scale(${p})`, background: '#fff', color: C.dark, borderRadius: left ? '50px 50px 50px 8px' : '50px 50px 8px 50px', padding: `${size * 0.28}px ${size * 0.5}px`, fontFamily: DISPLAY, fontWeight: 900, fontSize: size, whiteSpace: 'nowrap', boxShadow: '0 24px 50px #0009' }}>{text}</div>
  );
};

/** Ondes sonores ; coupées (rouges, en pointillés) quand le son ne passe pas. */
const Ondes: React.FC<{ cx: number; cy: number; ok: boolean }> = ({ cx, cy, ok }) => {
  const t = useTime();
  return (
    <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
      {[0, 1, 2, 3].map((i) => {
        const u = (t * 0.9 + i / 4) % 1;
        const r = 230 + u * (ok ? 420 : 250);
        return [-1, 1].map((d) => <path key={`${i}${d}`} d={`M${cx + d * r * 0.8} ${cy - r * 0.6} A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${cx + d * r * 0.8} ${cy + r * 0.6}`} fill="none" stroke={ok ? C.green : C.red} strokeWidth="16" strokeLinecap="round" strokeDasharray={ok ? undefined : '34 46'} opacity={Math.sin(u * Math.PI)} />);
      })}
    </svg>
  );
};

const Coque: React.FC<{ at: number; off: number }> = ({ at, off }) => {
  const t = useTime();
  const p = usePop(at, 13);
  const o = ramp(t, off, 0.5);
  const w = 390;
  return (
    <div style={{ position: 'absolute', left: 345 - 150 * o, top: 600, transform: `scale(${p}) rotate(${-4 * o}deg)` }}>
      <div style={{ position: 'absolute', left: -26 + 560 * o, top: -26 + 60 * o, width: w + 52, height: w * 2.02 + 52, borderRadius: w * 0.22, background: 'linear-gradient(120deg,#ff9d42,#ff5a2b)', transform: `rotate(${24 * o}deg)`, boxShadow: '0 40px 80px #0009' }}>
        <div style={{ position: 'absolute', left: 50, top: 50, width: 160, height: 160, borderRadius: 48, background: '#0b0f22' }} />
      </div>
      <div style={{ position: 'relative' }}><Perso width={w} mood={o > 0.6 ? 'content' : 'triste'} /></div>
      <div style={{ position: 'absolute', left: -26 + 560 * o, top: -26 + 60 * o, width: w + 52, height: w * 2.02 + 52, boxSizing: 'border-box', borderRadius: w * 0.22, border: '30px solid #ff7434', transform: `rotate(${24 * o}deg)`, opacity: 1 - ramp(t, off + 0.12, 0.2) }} />
    </div>
  );
};

const HOLES = [150, 215, 280, 345, 410, 670, 735, 800, 865, 930];
/** Gros plan sur le bas du téléphone : la brosse chasse la poussière de la grille. */
const Grille: React.FC<{ at: number; brush: number; end: number }> = ({ at, brush, end }) => {
  const t = useTime();
  const p = usePop(at, 13);
  const clean = ramp(t, brush + 0.2, end - brush - 0.7);
  const bx = 150 + 780 * clean + Math.sin(t * 22) * 45 * (clean < 1 ? 1 : 0);
  const b = usePop(brush - 0.1, 14);
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translateY(${(1 - p) * 700}px)` }}>
      <div style={{ position: 'absolute', left: 40, top: 560, width: 1000, height: 640, borderRadius: '60px 60px 150px 150px', background: 'linear-gradient(170deg,#2e8bff,#6a4dff)', border: '26px solid #aab4d0', borderBottomWidth: 0, boxSizing: 'border-box' }} />
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
        <rect x="40" y="1010" width="1000" height="230" rx="110" fill="#c9d2e8" />
        <rect x="40" y="1130" width="1000" height="110" rx="55" fill="#8f9abb" />
        <rect x="450" y="1090" width="180" height="70" rx="35" fill="#0b0f22" />
        {HOLES.map((x, i) => {
          const gone = ramp(t, brush + 0.2 + ((x - 150) / 780) * (end - brush - 0.7), 0.15);
          return <g key={x}><circle cx={x} cy="1125" r="25" fill="#0b0f22" /><path d={`M${x - 24} 1120 q10 -30 28 -18 q22 6 18 24 q-10 24 -30 16 q-20 0 -16 -22`} fill="#a08a63" opacity={1 - gone} transform={`rotate(${i * 47} ${x} 1125)`} /></g>;
        })}
        {Array.from({ length: 26 }, (_, i) => {
          const t0 = brush + 0.25 + hash(i) * (end - brush - 0.7);
          const u = t - t0;
          if (u < 0 || u > 0.8) return null;
          const x0 = 150 + 780 * ramp(t0, brush + 0.2, end - brush - 0.7);
          return <circle key={i} cx={x0 + (hash(i, 2) - 0.5) * 700 * u} cy={1125 - 620 * u * hash(i, 3) + 700 * u * u} r={7 + 9 * hash(i, 4)} fill="#cdb488" opacity={1 - u / 0.8} />;
        })}
        <g transform={`translate(${bx} ${1105 + (1 - b) * 700}) rotate(24)`}>
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={-84 + i * 28} y="0" width="22" height="92" rx="8" fill={i % 2 ? '#fff' : '#bfe0ff'} />)}
          <rect x="-104" y="80" width="560" height="62" rx="31" fill={C.yellow} />
        </g>
      </svg>
    </div>
  );
};

/** Mémo vocal : on s'enregistre, puis la lecture reste muette. */
const Memo: React.FC<{ at: number; rec: number; play: number; dead: number }> = ({ at, rec, play, dead }) => {
  const t = useTime();
  const p = usePop(at, 13);
  const playing = t >= play;
  const flat = ramp(t, play + 0.25, 0.4);
  const amp = ramp(t, rec, 0.25) * (1 - 0.93 * flat);
  const shake = t >= dead ? Math.sin(t * 55) * 14 * Math.max(0, 1 - (t - dead) * 2.4) : 0;
  const color = playing ? (flat > 0.5 ? C.red : C.blue) : C.red;
  return (
    <div style={{ position: 'absolute', left: 325 + shake, top: 555, transform: `translateY(${(1 - p) * 700}px)` }}>
      <Phone width={430} glow={color}>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(170deg,#1a2348,#070b1a)', textAlign: 'center', fontFamily: DISPLAY, fontWeight: 900, color: '#fff' }}>
          <div style={{ marginTop: 130, fontSize: 48 }}>{playing ? 'LECTURE' : 'MÉMO VOCAL'}</div>
          <div style={{ height: 330, marginTop: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
            {Array.from({ length: 20 }, (_, i) => <div key={i} style={{ width: 11, borderRadius: 6, background: color, height: 14 + 270 * amp * Math.abs(Math.sin(t * (7 + 5 * hash(i)) + i)) * (0.4 + 0.6 * hash(i, 5)) }} />)}
          </div>
          <div style={{ margin: '50px auto 0', width: 150, height: 150, borderRadius: 75, border: '9px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {playing ? <svg width="80" height="80" viewBox="0 0 24 24"><path d="M7 4 L20 12 L7 20 Z" fill="#fff" /></svg> : <div style={{ width: 96, height: 96, borderRadius: 48, background: C.red, transform: `scale(${0.88 + 0.12 * Math.sin(t * 8)})` }} />}
          </div>
        </div>
      </Phone>
    </div>
  );
};

const Piece: React.FC<{ at: number; icon: string; text: string; left: number; ok: number }> = ({ at, icon, text, left, ok }) => {
  const p = usePop(at, 10);
  const v = usePop(ok, 9);
  return (
    <div style={{ position: 'absolute', left, top: 1110, width: 440, padding: '26px 0 30px', borderRadius: 44, background: '#fff', textAlign: 'center', transform: `scale(${p}) rotate(${left < 300 ? -4 : 4}deg)`, boxShadow: '0 30px 60px #0009' }}>
      <div style={{ fontSize: 125, lineHeight: 1.15 }}>{icon}</div>
      <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 50, color: C.dark, whiteSpace: 'nowrap' }}>{text}</div>
      <svg width="120" height="120" viewBox="0 0 120 120" style={{ position: 'absolute', right: -24, top: -44, transform: `scale(${v})` }}><circle cx="60" cy="60" r="56" fill={C.green} /><path d="M32 62 L52 82 L90 40" fill="none" stroke="#fff" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </div>
  );
};

/** Bouton d'appel barré : on n'appelle pas, on écrit. */
const PasAppel: React.FC<{ at: number; no: number }> = ({ at, no }) => {
  const t = useTime();
  const p = usePop(at, 10);
  const x = ramp(t, no, 0.22);
  const ring = x > 0 ? 0 : Math.sin(t * 40) * 9;
  return (
    <svg width="640" height="640" viewBox="-160 -160 320 320" style={{ position: 'absolute', left: 220, top: 690, overflow: 'visible', transform: `scale(${p}) rotate(${ring}deg)` }}>
      <circle r="130" fill={x > 0.5 ? '#46506e' : C.green} />
      <path d="M-62 -40 q-14 -26 12 -38 q14 -4 20 10 l10 24 q3 12 -10 20 q12 30 42 44 q10 -12 22 -8 l22 12 q14 8 6 22 q-14 24 -42 14 q-62 -26 -82 -100" fill="#fff" />
      <path d="M-100 -100 L100 100" stroke={C.red} strokeWidth="30" strokeLinecap="round" strokeDasharray="283" strokeDashoffset={283 * (1 - x)} opacity={x > 0 ? 1 : 0} />
    </svg>
  );
};

const Numero: React.FC<{ at: number; n: number }> = ({ at, n }) => {
  const p = usePop(at, 9);
  return <div style={{ position: 'absolute', left: 60, top: 500, width: 150, height: 150, borderRadius: 75, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontWeight: 900, fontSize: 104, lineHeight: '146px', textAlign: 'center', transform: `scale(${p}) rotate(-8deg)`, boxShadow: '0 20px 40px #0009', zIndex: 2 }}>{n}</div>;
};

/** Appel raté → trois tests → micro ou haut-parleur réparé → « ne m'appelle pas, écris ». */
export const Allo: React.FC<Props> = ({ titles, bulles, cues }) => {
  const t = useTime();
  const { coque, coqueOff, grille, brosse, memo, rec, lecture, rien, pieces, pieces2, repare, pas, pasNon } = cues;
  const heal = t >= repare;
  const title = [...titles].reverse().find((x) => t >= x.at - 0.05) ?? titles[0];
  const intro = usePop(-0.35, 13);
  const back = usePop(pieces - 0.1, 13);
  const hop = heal ? Math.abs(Math.sin((t - repare) * 8)) * 45 * Math.max(0, 1 - (t - repare)) : 0;
  const mood: Mood = heal ? 'content' : t > 0.7 && t < 2 ? 'peur' : 'triste';
  let view: React.ReactNode;
  if (t < coque) view = <><Ondes cx={540} cy={1010} ok={false} /><div style={{ position: 'absolute', left: 350, top: 640, transform: `scale(${0.7 + 0.3 * intro}) rotate(${Math.sin(t * 8) * 5}deg)` }}><Perso width={380} mood={mood} glow={C.red} /></div></>;
  else if (t < grille) view = <Coque at={coque} off={coqueOff} />;
  else if (t < memo) view = <Grille at={grille} brush={brosse} end={memo} />;
  else if (t < pieces - 0.1) view = <Memo at={memo} rec={rec} play={lecture} dead={rien} />;
  else if (t < pas) view = <>{heal ? <Ondes cx={540} cy={850} ok /> : null}<div style={{ position: 'absolute', left: 390, top: 560 - hop, transform: `scale(${back}) rotate(${heal ? Math.sin(t * 7) * 4 : 0}deg)` }}><Perso width={300} mood={mood} glow={heal ? C.green : C.blue} /></div></>;
  else view = <PasAppel at={pas} no={pasNon} />;
  const numeros = [coque, grille, memo];
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 50%, ${heal && t < pas ? C.green : C.blue}66, transparent 62%)`, opacity: t >= coque ? 1 : 0 }} />
      {view}
      {t < coque ? bulles.map((b) => <Bubble key={b.at} {...b} />) : null}
      {numeros.map((at, i) => (t >= at && t < (numeros[i + 1] ?? rien) ? <Numero key={at} at={at} n={i + 1} /> : null))}
      {t >= pieces - 0.1 && t < pas ? <><Piece at={pieces} icon="🎤" text="MICRO" left={75} ok={repare} /><Piece at={pieces2} icon="🔊" text="HAUT-PARLEUR" left={565} ok={repare + 0.12} /></> : null}
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: heal ? 0.7 * (1 - ramp(t, repare, 0.25)) : 0 }} />
      <Header>
        <Big key={`a${title.at}`} at={title.at - 0.1} size={112}>{title.top}</Big>
        <Big key={`b${title.at}`} at={title.at + 0.08} size={132} color={heal && t < pas ? C.green : C.yellow}>{title.accent}</Big>
      </Header>
    </>
  );
};
