import React from 'react';
import { interpolateColors } from 'remotion';
import { Big, C, DISPLAY, hash, Header, Phone, Plug, ramp, usePop, useTime } from '../lib';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'chaud' }>;
type Visage = 'chaud' | 'froid' | 'content' | 'dodo';

/** Téléphone à visage dont la couleur suit la chaleur (0 = frais, 1 = brûlant). */
const Tel: React.FC<{ width: number; heat: number; face: Visage; children?: React.ReactNode }> = ({ width, heat, face, children }) => {
  const t = useTime();
  const top = interpolateColors(heat, [0, 0.5, 1], ['#38a8ff', '#ff9d42', '#ff3b2e']);
  const low = interpolateColors(heat, [0, 0.5, 1], ['#5b6cff', '#ff5a4f', '#a3081c']);
  const blink = t % 2.3 > 2.18 ? 0.1 : 1;
  const shiver = face === 'froid' ? Math.sin(t * 70) * 4 : 0;
  return (
    <Phone width={width} glow={top}>
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(165deg, ${top}, ${low})` }} />
      <svg viewBox="0 0 300 620" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <g transform={`translate(${shiver} 0)`} stroke="#fff" strokeLinecap="round" fill="none">
          {[95, 205].map((x) => face === 'dodo'
            ? <path key={x} d={`M${x - 28} 258 q28 26 56 0`} strokeWidth="13" />
            : <g key={x} stroke="none"><ellipse cx={x} cy="255" rx="29" ry={35 * blink} fill="#fff" /><circle cx={x} cy={face === 'chaud' ? 246 : 257} r={16 * blink} fill="#0b0b14" /></g>)}
          {face === 'chaud' ? <><path d="M56 204 L116 186 M244 204 L184 186" strokeWidth="11" /><ellipse cx="150" cy="362" rx="42" ry="36" fill="#0b0b14" stroke="none" /><path d={`M122 366 h56 v${44 + 8 * Math.sin(t * 16)} a28 28 0 0 1 -56 0 Z`} fill="#ff7d95" stroke="none" /></> : null}
          {face === 'froid' ? <path d="M98 356 l17 -20 l17 20 l17 -20 l17 20 l17 -20 l17 20" strokeWidth="12" strokeLinejoin="round" /> : null}
          {face === 'content' ? <path d="M95 335 Q150 400 205 335" strokeWidth="15" /> : null}
          {face === 'dodo' ? <ellipse cx="150" cy="350" rx={15 + 4 * Math.sin(t * 5)} ry={17 + 5 * Math.sin(t * 5)} fill="#fff" stroke="none" /> : null}
        </g>
      </svg>
      {children}
    </Phone>
  );
};

/** Vapeur et gouttes de sueur autour d'un téléphone. */
const Vapeur: React.FC<{ x: number; y: number; w: number; force: number }> = ({ x, y, w, force }) => {
  const t = useTime();
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => {
        const u = (t * 0.75 + i / 9) % 1;
        const s = 60 + 100 * u;
        return <div key={`v${i}`} style={{ position: 'absolute', left: x + w * hash(i) - s / 2 + Math.sin(t * 3 + i) * 16, top: y + 30 - 210 * u, width: s, height: s, borderRadius: '50%', background: '#fff', opacity: force * 0.42 * Math.sin(Math.PI * u), filter: 'blur(14px)' }} />;
      })}
      {[0, 1, 2, 3].map((i) => {
        const u = (t * 1.1 + i * 0.27) % 1;
        const side = i % 2 ? 1 : -1;
        return <svg key={`g${i}`} width="54" height="74" viewBox="0 0 54 74" style={{ position: 'absolute', left: x + w / 2 + side * (w / 2 + 8 + 100 * u) - 27, top: y + 150 + i * 40 - 120 * u + 300 * u * u, opacity: force * (1 - u) }}><path d="M27 2 Q52 38 50 50 A23 23 0 0 1 4 50 Q2 38 27 2 Z" fill="#8fdcff" /></svg>;
      })}
    </>
  );
};

const Thermo: React.FC<{ x: number; y: number; level: number }> = ({ x, y, level }) => (
  <svg width="150" height="560" viewBox="0 0 150 560" style={{ position: 'absolute', left: x, top: y }}>
    <path d="M40 60 a35 35 0 0 1 70 0 V400 a66 66 0 1 1 -70 0 Z" fill={C.dark} stroke="#fff" strokeWidth="12" />
    <circle cx="75" cy="456" r="44" fill={C.red} /><rect x="60" y={410 - 335 * level} width="30" height={335 * level + 20} rx="15" fill={C.red} />
    {[100, 170, 240, 310].map((l) => <path key={l} d={`M118 ${l} h22`} stroke="#fff" strokeWidth="9" strokeLinecap="round" />)}
  </svg>
);

const Interdit: React.FC<{ at: number; x: number; y: number; r: number }> = ({ at, x, y, r }) => {
  const p = usePop(at, 9);
  return <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}><g transform={`translate(${x} ${y}) scale(${p})`} stroke={C.red} strokeWidth={r * 0.17} fill="none"><circle r={r} /><path d={`M${-r * 0.7} ${-r * 0.7} L${r * 0.7} ${r * 0.7}`} /></g></svg>;
};

/** Frigo ouvert, clayettes et porte ; le téléphone est posé dedans. */
const Frigo: React.FC<{ door: number }> = ({ door }) => (
  <svg width="900" height="900" viewBox="0 0 900 900" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
    <rect x="130" y="0" width="560" height="880" rx="46" fill="#dfe8f7" /><rect x="166" y="36" width="488" height="808" rx="26" fill="#b9e6ff" /><rect x="166" y="36" width="488" height="90" rx="26" fill="#fff" opacity="0.8" />
    <path d="M166 700 H654 M166 262 H280 M540 262 H654" stroke="#fff" strokeWidth="14" />
    <g fontSize="96"><text x="172" y="246">🥛</text><text x="546" y="246">🧀</text><text x="180" y="824">🥕</text><text x="300" y="824">🍅</text><text x="420" y="824">🥬</text><text x="540" y="824">🍓</text></g>
    <path d={`M690 14 L${690 + 200 * door} ${-26} V906 L690 866 Z`} fill="#eef4ff" stroke="#aebcd6" strokeWidth="6" /><path d={`M${690 + 165 * door} 330 v210`} stroke="#8a97b5" strokeWidth="20" strokeLinecap="round" />
  </svg>
);

/** Buée et gouttes sur la face intérieure de l'écran. */
const Buee: React.FC<{ at: number }> = ({ at }) => {
  const t = useTime();
  const k = ramp(t, at, 1.1);
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 45%, #e9f6ff55, #e9f6ffdd)', opacity: k }} />
      {Array.from({ length: 26 }, (_, i) => {
        const p = ramp(t, at + 0.25 + i * 0.06, 0.3);
        const s = 18 + 34 * hash(i, 3);
        const fall = i % 4 === 0 ? 130 * Math.max(0, t - at - 1) : 0;
        return <div key={i} style={{ position: 'absolute', left: `${4 + 88 * hash(i)}%`, top: `calc(${8 + 84 * hash(i, 2)}% + ${fall}px)`, width: s, height: s * 1.2, borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%', background: 'radial-gradient(circle at 35% 30%, #fff, #7fcfff 55%, #3a9be0)', transform: `scale(${p})` }} />;
      })}
    </>
  );
};

const Pastille: React.FC<{ at: number; icon: string; text: string; top: number }> = ({ at, icon, text, top }) => {
  const p = usePop(at, 11);
  return (
    <div style={{ position: 'absolute', left: 560, top, width: 400, height: 170, borderRadius: 40, background: C.card, border: `6px solid ${C.green}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 14, paddingLeft: 20, color: '#fff', fontFamily: DISPLAY, fontWeight: 900, fontSize: 43, lineHeight: 1.02, letterSpacing: -1, transform: `translateX(${(1 - p) * 260}px) scale(${p})`, boxShadow: '0 24px 50px #0008' }}>
      <span style={{ fontSize: 78 }}>{icon}</span><span style={{ whiteSpace: 'pre-line' }}>{text}</span>
    </div>
  );
};

/** Batterie souple vue dans le téléphone ; `gonfle` 0→1. */
const Pack: React.FC<{ x: number; y: number; gonfle: number; heat: number }> = ({ x, y, gonfle, heat }) => {
  const t = useTime();
  const g = 125 * gonfle + (gonfle > 0.9 ? 9 * Math.sin(t * 13) : 0);
  return (
    <svg width="520" height="760" viewBox="-260 -380 520 760" style={{ position: 'absolute', left: x - 260, top: y - 380, overflow: 'visible' }}>
      <defs><linearGradient id="pack" x1="0" x2="1"><stop offset="0" stopColor="#3b4152" /><stop offset="0.45" stopColor="#8d96ad" /><stop offset="1" stopColor="#2c3140" /></linearGradient></defs>
      <path d={`M-150 -270 Q0 ${-270 - g * 0.6} 150 -270 Q${150 + g} 0 150 270 Q0 ${270 + g * 0.6} -150 270 Q${-150 - g} 0 -150 -270 Z`} fill="url(#pack)" stroke={heat > 0.5 ? C.red : '#c8d0e4'} strokeWidth="9" />
      <rect x="-62" y="-330" width="124" height="66" rx="14" fill={C.yellow} />
      <path d="M28 -128 L-62 20 L-8 20 L-28 132 L66 -26 L10 -26 Z" fill={heat > 0.5 ? C.red : C.yellow} stroke={C.dark} strokeWidth="8" strokeLinejoin="round" transform={`scale(${1 + 0.35 * gonfle})`} />
    </svg>
  );
};

/** « Ton téléphone chauffe ? » : l'idée reçue du frigo, les bons gestes, puis la batterie qui gonfle. */
export const Chaud: React.FC<Props> = ({ titles, cues }) => {
  const t = useTime();
  const { frigo, interdit, buee, gestes, debranche, coque, ombre, encore, batterie, gonfle, stop, charge } = cues;
  const title = [...titles].reverse().find((x) => t >= x.at - 0.05) ?? titles[0];
  const starts = [frigo, buee, gestes, encore, batterie, gonfle].filter((s) => t >= s);
  const from = starts.length ? starts[starts.length - 1] : -0.4;
  const pop = usePop(from, 14);
  const enter = 0.86 + 0.14 * pop;
  const bob = Math.sin(t * 2.6) * 9;
  const cool = ramp(t, debranche, 0.4) * 0.3 + ramp(t, coque, 0.4) * 0.3 + ramp(t, ombre, 0.6) * 0.4;
  const swell = ramp(t, gonfle + 0.15, 0.95);
  const froid = t >= frigo && t < gestes;
  const frais = t >= gestes && t < encore;
  const tint = froid ? '#38c6ff' : frais ? interpolateColors(cool, [0, 1], ['#ff5a2e', C.green]) : '#ff3b2e';
  const accent = froid ? '#6fd8ff' : t >= stop ? '#ff5a62' : frais ? C.green : C.yellow;
  const slide = 1 - usePop(frigo, 13);
  const off = ramp(t, coque, 0.55);
  const shade = usePop(ombre, 11);
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 55%, ${tint}88, transparent 64%)` }} />
      {t < frigo ? (
        <div style={{ position: 'absolute', inset: 0, transformOrigin: '50% 52%', transform: `scale(${enter}) translateY(${bob}px)` }}>
          <div style={{ position: 'absolute', left: 300, top: 590 }}><Tel width={410} heat={0.55 + 0.45 * ramp(t, -0.2, 0.9)} face="chaud" /></div>
          <Vapeur x={300} y={590} w={410} force={1} /><Thermo x={800} y={720} level={0.3 + 0.7 * ramp(t, 0, 0.9)} />
        </div>
      ) : null}
      {t >= frigo && t < buee ? (
        <>
          <div style={{ position: 'absolute', left: 100 + 1000 * slide, top: 560, width: 900, height: 900, transform: 'scale(0.98)' }}>
            <Frigo door={ramp(t, frigo + 0.1, 0.5)} />
            <div style={{ position: 'absolute', left: 285, top: 150 - 260 * (1 - ramp(t, frigo + 0.4, 0.4)), opacity: ramp(t, frigo + 0.35, 0.15) }}><Tel width={250} heat={0.9 - 0.6 * ramp(t, interdit, 0.6)} face="froid" /></div>
          </div>
          <Interdit at={interdit} x={500} y={980} r={330} />
        </>
      ) : null}
      {t >= buee && t < gestes ? (
        <div style={{ position: 'absolute', left: 320, top: 555, transform: `scale(${enter}) translateY(${bob}px) rotate(${Math.sin(t * 2) * 2}deg)` }}><Tel width={432} heat={0} face="froid"><Buee at={buee + 0.55} /></Tel></div>
      ) : null}
      {t >= gestes && t < encore ? (
        <>
          <div style={{ position: 'absolute', left: 0, top: 1405 + 700 * ramp(t, debranche, 0.45) + bob }}><Plug x={295} y={0} color="#39436b" /></div>
          <div style={{ position: 'absolute', left: 110, top: 660, transform: `scale(${enter}) translateY(${bob}px)` }}>
            <Tel width={370} heat={1 - cool} face={t >= ombre ? 'content' : 'chaud'} />
            <div style={{ position: 'absolute', left: -20 - 620 * off, top: -20 + 160 * off, width: 410, height: 787, borderRadius: 78, border: '30px solid #ff4fa0', boxSizing: 'border-box', transform: `rotate(${-38 * off}deg)`, opacity: off < 1 ? 1 : 0, boxShadow: 'inset 0 0 0 5px #0003, 0 20px 40px #0006' }} />
          </div>
          {t < ombre ? <Vapeur x={110} y={660} w={370} force={1 - cool} /> : null}
          <div style={{ position: 'absolute', left: 70, top: 510, fontSize: 290, lineHeight: 1, transform: `translateY(${(1 - shade) * -420}px) rotate(${-10 + bob * 0.4}deg)`, opacity: Math.min(1, shade * 2), filter: 'drop-shadow(0 26px 24px #0008)' }}>☂️</div>
          <Pastille at={debranche} icon="🔌" text={'Débranche'} top={720} /><Pastille at={coque} icon="📱" text={'Enlève\nla coque'} top={920} /><Pastille at={ombre} icon="☂️" text={"Pose-le\nà l'ombre"} top={1120} />
        </>
      ) : null}
      {t >= encore && t < batterie ? (
        <>
          <div style={{ position: 'absolute', left: 325, top: 600, transform: `scale(${enter}) rotate(${Math.sin(t * 1.6) * 3}deg)` }}><Tel width={410} heat={0.35 + 0.65 * ramp(t, encore, 0.8)} face="dodo" /></div>
          <Vapeur x={325} y={600} w={410} force={1} />
          {[0, 1, 2].map((i) => { const u = (t * 0.7 + i / 3) % 1; return <div key={i} style={{ position: 'absolute', left: 745 + 110 * u, top: 830 - 260 * u, fontFamily: DISPLAY, fontSize: 70 + 70 * u, fontWeight: 900, color: '#fff', opacity: Math.sin(Math.PI * u) }}>Z</div>; })}
        </>
      ) : null}
      {t >= batterie ? (
        <div style={{ position: 'absolute', inset: 0, transformOrigin: '50% 52%', transform: `translateX(${t >= gonfle && t < stop ? Math.sin(t * 55) * 6 * swell : 0}px) scale(${enter})` }}>
          <div style={{ position: 'absolute', left: 325, top: 570 }}><Phone width={430} glow={C.red}><div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg,#1b2440,#0a0f20)' }} /></Phone></div>
          <Pack x={540} y={1005} gonfle={swell} heat={t >= gonfle ? 1 : 0} />
          {t < gonfle ? <Vapeur x={345} y={690} w={390} force={0.8} /> : null}
        </div>
      ) : null}
      {t >= charge ? <><Plug x={540} y={1395 + 45 * Math.abs(Math.sin((t - charge) * 5))} color="#39436b" /><Interdit at={charge + 0.25} x={540} y={1010} r={330} /></> : null}
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: t >= frigo ? 0.35 * (1 - ramp(t, from, 0.2)) : 0 }} />
      <Header>
        <Big key={`a${title.at}`} at={title.at - 0.1} size={112}>{title.top}</Big>
        <Big key={`b${title.at}`} at={title.at + 0.08} size={132} color={accent}>{title.accent}</Big>
      </Header>
    </>
  );
};
