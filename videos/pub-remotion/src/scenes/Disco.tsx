import React from 'react';
import { Big, C, DISPLAY, hash, Header, Phone, ramp, usePop, useTime } from '../lib';
import { Eclats, Mood, Perso } from '../Perso';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'disco' }>;
const NEONS = ['#ff3fa4', '#38c6ff', '#b06bff', '#30d158', '#ffd60a'];

/** Scintillement doux (moins de 3 variations par seconde) : 0 = écran normal, 1 = sombre. */
const clignote = (t: number): number => 0.5 + 0.5 * Math.sin(t * 15) * Math.sin(t * 2.3 + 1);

const Boule: React.FC<{ chute: number }> = ({ chute }) => {
  const t = useTime();
  return (
    <svg width="260" height="460" viewBox="-130 -230 260 460" style={{ position: 'absolute', left: 90, top: 440 - 950 * chute, overflow: 'visible' }}>
      <path d="M0 -400 V-100" stroke="#8a93a8" strokeWidth="8" />
      <defs><clipPath id="rond"><circle r="104" /></clipPath><radialGradient id="reflet" cx="0.35" cy="0.3"><stop offset="0" stopColor="#fff" stopOpacity="0.85" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.6" /></radialGradient></defs>
      <g clipPath="url(#rond)"><rect x="-110" y="-110" width="220" height="220" fill="#39415f" />
        {Array.from({ length: 64 }, (_, i) => { const row = Math.floor(i / 8); const x = ((i % 8) * 30 + t * 50) % 240 - 120; return <rect key={i} x={x} y={-108 + row * 27} width="26" height="23" rx="3" fill={i % 3 ? '#aab6d8' : NEONS[(i + row) % 5]} opacity={0.55 + 0.45 * hash(i + row)} />; })}
      </g>
      <circle r="104" fill="url(#reflet)" />
    </svg>
  );
};

/** Faisceaux et taches de lumière de la piste de danse. */
const Lumieres: React.FC<{ force: number }> = ({ force }) => {
  const t = useTime();
  return (
    <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, opacity: force, mixBlendMode: 'screen' }}>
      <defs>{NEONS.map((c, i) => <linearGradient key={c} id={`neon${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity="0.55" /><stop offset="1" stopColor={c} stopOpacity="0" /></linearGradient>)}</defs>
      {NEONS.map((c, i) => <path key={c} d="M-14 0 L14 0 L190 1500 L-190 1500 Z" fill={`url(#neon${i})`} transform={`translate(${110 + 215 * i} -40) rotate(${26 * Math.sin(t * 1.5 + i * 1.3)})`} />)}
      {Array.from({ length: 34 }, (_, i) => <ellipse key={i} cx={((hash(i) * 1200 + t * 170) % 1200) - 60} cy={500 + 950 * hash(i, 2)} rx="17" ry="12" fill={NEONS[i % 5]} opacity={0.35 + 0.5 * hash(i, 3)} />)}
    </svg>
  );
};

const Lunettes: React.FC<{ p: number }> = ({ p }) => (
  <svg width="330" height="130" viewBox="-165 -60 330 130" style={{ position: 'absolute', left: 40, top: 268 - 260 * (1 - p), opacity: Math.min(1, p * 2) }}>
    <path d="M-150 -40 H150 L142 -14 Q128 56 74 50 Q30 46 20 -12 H-20 Q-30 46 -74 50 Q-128 56 -142 -14 Z" fill="#0b0b14" stroke="#fff" strokeWidth="6" /><path d="M-118 -18 L-92 22 M-96 -18 L-70 22 M66 -18 L92 22 M88 -18 L114 22" stroke="#ffffff77" strokeWidth="9" />
  </svg>
);

const Etape: React.FC<{ at: number; icon: string; text: string }> = ({ at, icon, text }) => {
  const p = usePop(at, 11);
  return <div style={{ position: 'absolute', left: 165, top: 1280, width: 750, height: 130, borderRadius: 65, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontWeight: 900, fontSize: 62, letterSpacing: -2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22, transform: `scale(${p})`, boxShadow: '0 24px 50px #0009' }}><span style={{ fontSize: 74 }}>{icon}</span>{text}</div>;
};

/** Vue éclatée : châssis, écran soulevé et nappe qui grésille entre les deux. */
const Eclate: React.FC<{ from: number; nappe: number; chute: number }> = ({ from, nappe, chute }) => {
  const t = useTime();
  const o = ramp(t, from + 0.1, 0.6);
  const hot = ramp(t, nappe, 0.3);
  const casse = ramp(t, chute, 0.3);
  const x = 250 * o;
  const label = (at: number, left: number, top: number, text: string): React.ReactNode => <div style={{ position: 'absolute', left, top, padding: '8px 28px 14px', borderRadius: 26, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontWeight: 900, fontSize: 58, letterSpacing: -2, transform: `scale(${ramp(t, at, 0.25)})`, boxShadow: '0 16px 34px #0009' }}>{text}</div>;
  return (
    <>
      <div style={{ position: 'absolute', left: 350 - x + 10, top: 610 }}>
        <Phone width={380} glow="#38c6ff"><div style={{ position: 'absolute', inset: 0, background: '#10182c' }} /><svg viewBox="0 0 300 620" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}><rect x="24" y="250" width="120" height="330" rx="14" fill="#3b4152" stroke="#8d96ad" strokeWidth="5" /><rect x="164" y="60" width="112" height="330" rx="12" fill="#1e7a4c" /><rect x="184" y="90" width="70" height="60" rx="6" fill="#0b0b14" /><rect x="184" y="172" width="70" height="44" rx="6" fill="#0b0b14" /><rect x="190" y="420" width="84" height="150" rx="14" fill="#2c3347" /><circle cx="70" cy="110" r="36" fill="#0b0b14" stroke="#59627d" strokeWidth="8" /></svg></Phone>
      </div>
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, opacity: o }}>
        <path d="M430 885 C520 790 560 1010 650 890" fill="none" stroke="#7a3d00" strokeWidth="58" /><path d="M430 885 C520 790 560 1010 650 890" fill="none" stroke={hot > 0.5 ? '#ff7a3c' : '#ffb454'} strokeWidth="46" />
        {[-13, 0, 13].map((d) => <path key={d} d={`M430 ${885 + d} C520 ${790 + d} 560 ${1010 + d} 650 ${890 + d}`} fill="none" stroke="#7a3d0099" strokeWidth="4" />)}
        {hot > 0 ? <g transform={`translate(540 ${888 + 4 * Math.sin(t * 30)}) scale(${hot})`}>{Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283 + Math.floor(t * 8); const l = 62 + 34 * hash(i, Math.floor(t * 8)); return <path key={i} d={`M${Math.cos(a) * 22} ${Math.sin(a) * 22} L${Math.cos(a + 0.25) * l * 0.6} ${Math.sin(a + 0.25) * l * 0.6} L${Math.cos(a) * l} ${Math.sin(a) * l}`} stroke="#fff27a" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />; })}<circle r="22" fill="#fff" /></g> : null}
      </svg>
      <div style={{ position: 'absolute', left: 350 + x, top: 610 + (casse > 0 && casse < 1 ? 18 * Math.sin(casse * 20) : 0) }}><div style={{ filter: `brightness(${1 - 0.55 * clignote(t)})` }}><Perso width={380} mood="triste" crackAt={chute} glow="#38c6ff" /></div></div>
      {label(from + 0.45, 690, 560, "L'ÉCRAN")}{label(nappe, 400, 1010, 'LA NAPPE')}
      <Eclats x={790} y={1000} at={chute} />
    </>
  );
};

/** « Ton écran clignote ? » : boîte de nuit, redémarrage, puis coupable. */
export const Disco: React.FC<Props> = ({ titles, cues }) => {
  const t = useTime();
  const { nuit, stop, redemarre, encore, ecran, nappe, chute, soir, noir, fin } = cues;
  const title = [...titles].reverse().find((x) => t >= x.at - 0.05) ?? titles[0];
  const starts = [stop, redemarre, encore, ecran, soir].filter((s) => t >= s);
  const from = starts.length ? starts[starts.length - 1] : -0.4;
  const pop = usePop(from, 13);
  const verres = usePop(nuit, 10);
  const ban = usePop(stop + 0.15, 9);
  const fete = t < stop ? 0.35 + 0.65 * ramp(t, nuit - 0.3, 0.5) : t >= soir ? 1 - ramp(t, noir, 0.5) : 0;
  const boot = ramp(t, redemarre + 0.35, 0.95);
  const ferme = t >= noir;
  const flick = t < stop || (t >= encore && t < ecran) || (t >= soir && t < noir) ? 0.6 * clignote(t) : 0;
  const danse = t < stop && t > nuit - 0.2 ? 1 : t >= soir && !ferme ? 0.6 : 0;
  const mood: Mood = t < nuit ? 'triste' : t < stop ? 'content' : t < redemarre ? 'peur' : t >= encore && t < ecran ? 'peur' : ferme ? 'ko' : 'triste';
  const teinte = ferme ? '#1a1030' : t >= ecran ? '#38c6ff' : t >= redemarre && t < encore ? C.green : t >= stop && t < redemarre ? C.red : '#b06bff';
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 55%, ${teinte}77, transparent 64%)` }} />
      {fete > 0 ? <Lumieres force={fete} /> : null}
      {t < redemarre ? <Boule chute={t >= stop ? ramp(t, stop, 0.4) : 1 - ramp(t, nuit - 0.45, 0.45)} /> : t >= soir ? <Boule chute={ramp(t, noir, 0.5)} /> : null}
      {t < ecran || t >= soir ? (
        <div style={{ position: 'absolute', left: 340, top: 590, transformOrigin: '50% 90%', transform: `scale(${0.88 + 0.12 * pop}) translate(${danse * Math.sin(t * 6.5) * 46}px, ${-danse * Math.abs(Math.sin(t * 6.5)) * 34}px) rotate(${danse * Math.sin(t * 6.5) * 9 + 14 * ramp(t, noir, 0.4)}deg)` }}>
          <div style={{ filter: `brightness(${ferme ? 0.28 : 1 - flick})` }}><Perso width={400} mood={t >= redemarre && boot < 1 && t < encore ? 'eteint' : t >= redemarre && t < encore ? 'content' : mood} glow={teinte} /></div>
          {t >= nuit && t < stop ? <Lunettes p={verres} /> : null}
          {t >= redemarre && t < encore && boot < 1 ? <svg width="400" height="808" style={{ position: 'absolute', inset: 0 }}><circle cx="200" cy="404" r="118" fill="none" stroke="#ffffff22" strokeWidth="18" /><circle cx="200" cy="404" r="118" fill="none" stroke={C.green} strokeWidth="18" strokeLinecap="round" strokeDasharray="742" strokeDashoffset={742 * (1 - boot)} transform="rotate(-90 200 404)" /></svg> : null}
        </div>
      ) : null}
      {t >= stop && t < redemarre ? <div style={{ position: 'absolute', left: 300, top: 790, width: 480, height: 480, background: C.red, clipPath: 'polygon(29% 0,71% 0,100% 29%,100% 71%,71% 100%,29% 100%,0 71%,0 29%)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${ban}) rotate(-6deg)`, color: '#fff', fontFamily: DISPLAY, fontWeight: 900, fontSize: 158, letterSpacing: -6 }}>STOP</div> : null}
      {t >= redemarre && t < encore ? <Etape at={redemarre + 0.3} icon="🔄" text="REDÉMARRE-LE" /> : null}
      {t >= ecran && t < soir ? <div style={{ position: 'absolute', inset: 0, transformOrigin: '50% 52%', transform: `translateX(-22px) scale(${0.85 + 0.1 * pop})` }}><Eclate from={ecran} nappe={nappe} chute={chute} /></div> : null}
      {ferme ? <div style={{ position: 'absolute', left: 130, top: 1140, width: 820, padding: '16px 0 26px', borderRadius: 30, border: `10px solid ${C.yellow}`, boxSizing: 'border-box', background: '#0b0b14f2', color: C.yellow, fontFamily: DISPLAY, fontWeight: 900, fontSize: 104, lineHeight: 1, letterSpacing: -4, textAlign: 'center', transform: `scale(${ramp(t, fin, 0.25)}) rotate(-5deg)`, boxShadow: '0 30px 70px #000' }}>FERMÉ 🌙</div> : null}
      <Header>
        <Big key={`a${title.at}`} at={title.at - 0.1} size={112}>{title.top}</Big>
        <Big key={`b${title.at}`} at={title.at + 0.08} size={132} color={t >= stop && t < redemarre ? '#ff5a62' : t >= redemarre && t < encore ? C.green : C.yellow}>{title.accent}</Big>
      </Header>
    </>
  );
};
