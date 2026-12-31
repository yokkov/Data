import React from 'react';
import { Battery, Big, C, DISPLAY, hash, Header, ramp, usePop, useTime } from '../lib';
import { Eclats, Perso } from '../Perso';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'voeux' }>;
type FinProps = Extract<Scene, { type: 'bonneannee' }>;
const COULEURS = [C.yellow, '#ff4f7b', '#38c6ff', C.green, '#b06bff'];

/** Feu d'artifice : gerbes régulières entre `from` et la fin de la scène. */
const Feux: React.FC<{ from: number }> = ({ from }) => {
  const t = useTime() - from;
  return (
    <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
      {Array.from({ length: 14 }, (_, k) => {
        const u = (t - k * 0.26) / 1.15;
        if (u < 0 || u > 1) return null;
        const x = 130 + 820 * hash(k, 5);
        const y = 560 + 560 * hash(k, 6);
        const r = (150 + 130 * hash(k, 7)) * (1 - (1 - u) ** 3);
        return Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2;
          const px = x + Math.cos(a) * r;
          const py = y + Math.sin(a) * r + 90 * u * u;
          return <g key={`${k}-${i}`} opacity={1 - u}><path d={`M${x + Math.cos(a) * r * 0.62} ${y + Math.sin(a) * r * 0.62 + 60 * u * u} L${px} ${py}`} stroke={COULEURS[k % 5]} strokeWidth="7" strokeLinecap="round" /><circle cx={px} cy={py} r="9" fill="#fff" /></g>;
        });
      })}
    </svg>
  );
};

const Confettis: React.FC<{ from: number }> = ({ from }) => {
  const t = useTime() - from;
  return (
    <>
      {Array.from({ length: 46 }, (_, i) => {
        const y = 440 + ((hash(i) * 1000 + t * (260 + 240 * hash(i, 2))) % 1000);
        return <div key={i} style={{ position: 'absolute', left: 1040 * hash(i, 3) + 26 * Math.sin(t * 3 + i), top: y, width: 18, height: 30, borderRadius: 5, background: COULEURS[i % 5], opacity: Math.min(1, Math.max(0, t * 3)) * Math.min(1, (1440 - y) / 120), transform: `rotate(${i * 40 + t * 260}deg) scaleY(${Math.cos(t * 7 + i)})` }} />;
      })}
    </>
  );
};

/** Chapeau de fête posé sur le haut d'un téléphone. */
const Chapeau: React.FC<{ x: number; y: number; scale?: number }> = ({ x, y, scale = 1 }) => (
  <svg width="240" height="260" viewBox="-120 -240 240 260" style={{ position: 'absolute', left: x - 120, top: y - 240, transformOrigin: '120px 240px', transform: `scale(${scale}) rotate(14deg)`, overflow: 'visible' }}>
    <path d="M0 -210 L92 0 Q0 28 -92 0 Z" fill="#ff4f7b" /><path d="M-34 -132 L46 -106 L62 -68 L-54 -88 Z M-72 -44 L78 -30 L90 -4 L-88 -10 Z" fill={C.yellow} /><circle cy="-212" r="30" fill="#fff" />
  </svg>
);

const Bulle: React.FC<{ at: number; text: string }> = ({ at, text }) => {
  const p = usePop(at, 9);
  return (
    <div style={{ position: 'absolute', left: 690, top: 600, minWidth: 250, padding: '10px 34px 20px', boxSizing: 'border-box', borderRadius: 60, background: '#fff', color: C.dark, fontFamily: DISPLAY, fontWeight: 900, fontSize: 130, lineHeight: 1.1, textAlign: 'center', transformOrigin: '10% 100%', transform: `scale(${p}) rotate(4deg)`, boxShadow: '0 24px 50px #0009' }}>
      {text}
      <svg width="80" height="70" style={{ position: 'absolute', left: 24, bottom: -52 }}><path d="M10 0 H76 L0 68 Z" fill="#fff" /></svg>
    </div>
  );
};

const Etiquette: React.FC<{ at: number; x: number; y: number; text: string }> = ({ at, x, y, text }) => {
  const p = usePop(at, 8);
  return <div style={{ position: 'absolute', left: x, top: y, padding: '8px 34px 16px', borderRadius: 32, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontWeight: 900, fontSize: 96, letterSpacing: -3, transform: `scale(${p}) rotate(-8deg)`, boxShadow: '0 24px 50px #0009' }}>{text}</div>;
};

/** Le téléphone dévale quatre marches en rebondissant. */
const Escalier: React.FC<{ from: number; dur: number }> = ({ from, dur }) => {
  const t = useTime();
  const u = Math.min(3.999, Math.max(0, ((t - from) / dur) * 4));
  const n = Math.floor(u);
  const f = u - n;
  const last = n === 3; // arrivée en bas : petit rebond sur place
  const x = 130 + 200 * n + (last ? 70 : 200) * f;
  const y = 720 + 165 * n + (last ? 60 : 165) * f * f - 230 * f * (1 - f) * (last ? 1 : 2);
  return (
    <>
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
        <path d="M0 860 H270 V1025 H470 V1190 H670 V1355 H1080 V1455 H0 Z" fill="#7a4a2b" /><path d="M0 860 H270 M270 1025 H470 M470 1190 H670 M670 1355 H1080" stroke="#c98a4b" strokeWidth="26" /><path d="M40 660 L880 1120" stroke="#e0b27a" strokeWidth="20" strokeLinecap="round" />{[0, 1, 2, 3].map((i) => <path key={i} d={`M${130 + 200 * i} ${708 + 110 * i} V${860 + 165 * i}`} stroke="#e0b27a" strokeWidth="13" />)}
      </svg>
      <div style={{ position: 'absolute', left: x - 75, top: y - 165, transform: `rotate(${u * 200}deg)`, transformOrigin: '50% 50%' }}><Perso width={160} mood={n >= 3 ? 'ko' : 'peur'} crackAt={from + dur * 0.25} glow={C.red} /></div>
      {[1, 2, 3].map((i) => <Eclats key={i} x={130 + 200 * i} y={860 + 165 * i} at={from + (dur * i) / 4} />)}
    </>
  );
};

/** Plongeon dans la cuvette : l'avant de la cuvette masque le bas du téléphone. */
const Toilettes: React.FC<{ plouf: number }> = ({ plouf }) => {
  const t = useTime();
  const fall = Math.min(1, Math.max(0, (t - plouf + 0.45) / 0.45));
  const u = t - plouf;
  return (
    <>
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}><rect x="330" y="600" width="420" height="330" rx="40" fill="#dfe7f5" /><rect x="310" y="580" width="460" height="54" rx="27" fill="#fff" /><circle cx="540" cy="700" r="26" fill="#aab6cf" /><ellipse cx="540" cy="1080" rx="300" ry="92" fill="#fff" /><ellipse cx="540" cy="1080" rx="232" ry="62" fill="#3fb4f0" /></svg>
      <div style={{ position: 'absolute', left: 445, top: 560 + 330 * fall * fall + (u > 0 ? 18 * Math.sin(u * 9) : 0), transform: `rotate(${-24 * fall}deg)` }}><Perso width={190} mood="peur" glow="#38c6ff" /></div>
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
        <path d="M308 1080 A232 62 0 0 0 772 1080 L840 1080 Q820 1290 660 1340 L680 1440 H400 L420 1340 Q260 1290 240 1080 Z" fill="#eef3fc" /><path d="M308 1080 A232 62 0 0 0 772 1080" fill="none" stroke="#b9c6de" strokeWidth="8" />
        {u > 0 && u < 1 ? Array.from({ length: 18 }, (_, i) => { const a = -Math.PI * (0.12 + (0.76 * i) / 17); const v = 520 + 420 * hash(i); return <circle key={i} cx={540 + Math.cos(a) * v * u} cy={1070 + Math.sin(a) * v * u + 1100 * u * u} r={12 + 18 * hash(i, 2)} fill="#7fd4ff" opacity={1 - u} />; }) : null}
      </svg>
      <Etiquette at={plouf} x={90} y={760} text="PLOUF !" />
    </>
  );
};

const Nuit: React.FC<{ pour: number }> = ({ pour }) => {
  const t = useTime();
  const p = usePop(pour, 9);
  return (
    <>
      <div style={{ position: 'absolute', left: 800, top: 560, width: 150, height: 150, borderRadius: '50%', boxShadow: 'inset -42px 18px 0 0 #ffe9a8', transform: 'rotate(180deg)' }} />
      {[[120, 610], [250, 760], [890, 820], [150, 1010], [930, 1080]].map(([x, y], i) => <div key={x} style={{ position: 'absolute', left: x, top: y, width: 14, height: 14, borderRadius: 9, background: '#fff', opacity: 0.45 + 0.5 * Math.sin(t * 4 + i) }} />)}
      <div style={{ position: 'absolute', left: 345, top: 590, filter: `brightness(${0.62 + 0.14 * Math.sin(t * 9)})`, transform: `rotate(${Math.sin(t * 2) * 3}deg)` }}><Perso width={390} mood="triste" glow={C.red} /></div>
      <div style={{ position: 'absolute', left: 215, top: 1090, padding: '34px 46px', borderRadius: 50, background: C.dark, border: `7px solid ${C.red}`, display: 'flex', alignItems: 'center', gap: 34, transform: `scale(${p * (1 + 0.03 * Math.sin(t * 12))}) rotate(-4deg)`, boxShadow: '0 26px 60px #000a' }}><Battery width={270} level={0.01} color={C.red} /><span style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 140, color: C.red, letterSpacing: -5 }}>1 %</span></div>
    </>
  );
};

/** Le téléphone fait le bilan de son année, puis demande une réparation pour la nouvelle. */
export const Voeux: React.FC<Props> = ({ titles, cues }) => {
  const t = useTime();
  const { quoi, cher, escalier, toilettes, plouf, nuit, pour, minuit, repare } = cues;
  const title = [...titles].reverse().find((x) => t >= x.at - 0.05) ?? titles[0];
  const starts = [cher, escalier, toilettes, nuit, minuit, repare].filter((s) => t >= s);
  const from = starts.length ? starts[starts.length - 1] : -0.4;
  const pop = usePop(from, 12);
  const neuf = t >= repare;
  const teinte = neuf ? C.green : t >= minuit ? '#b06bff' : t >= nuit ? '#23306b' : t >= toilettes ? '#38c6ff' : t >= cher ? C.red : '#ff9d42';
  const flip = ramp(t, minuit + 0.2, 0.55);
  const zoom = { position: 'absolute' as const, inset: 0, transformOrigin: '50% 52%', transform: `scale(${0.88 + 0.12 * pop})` };
  const page = (haut: string, bas: string, color: string): React.ReactNode => (
    <div style={{ position: 'absolute', inset: 0, borderRadius: 54, background: '#fff', overflow: 'hidden', fontFamily: DISPLAY, fontWeight: 900, textAlign: 'center', boxShadow: '0 40px 90px #000a' }}><div style={{ height: 130, background: color }} /><div style={{ fontSize: 290, lineHeight: '330px', color: C.dark, letterSpacing: -12 }}>{haut}</div><div style={{ fontSize: 88, color, lineHeight: 1 }}>{bas}</div></div>
  );
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 55%, ${teinte}88, transparent 64%)` }} />
      {t < cher ? <div style={zoom}><div style={{ position: 'absolute', left: 310, top: 695, transform: `translateY(${-Math.abs(Math.sin(t * 6)) * 24}px) rotate(${Math.sin(t * 3) * 3}deg)` }}><Perso width={365} mood="content" /><Chapeau x={190} y={14} scale={0.72} /></div><Bulle at={0.55} text={t >= quoi ? '?!' : '...'} /></div> : null}
      {t >= cher && t < escalier ? (
        <div style={zoom}><div style={{ position: 'absolute', left: 335, top: 590, transform: `rotate(${-4 + Math.sin(t * 9) * 2}deg)` }}><Perso width={410} mood="triste" crackAt={cher - 1} glow={C.red} /><div style={{ position: 'absolute', left: 250, top: 70, fontSize: 150, lineHeight: 1, transform: 'rotate(20deg)' }}>🩹</div><div style={{ position: 'absolute', left: 20, top: 590, fontSize: 150, lineHeight: 1, transform: 'rotate(-50deg)' }}>🩹</div></div></div>
      ) : null}
      {t >= escalier && t < toilettes ? <Escalier from={escalier} dur={1.25} /> : null}
      {t >= toilettes && t < nuit ? <div style={zoom}><Toilettes plouf={plouf} /></div> : null}
      {t >= nuit && t < minuit ? <div style={zoom}><Nuit pour={pour} /></div> : null}
      {t >= minuit && !neuf ? (
        <div style={zoom}><div style={{ position: 'absolute', left: 290, top: 640, width: 500, height: 600, transform: 'rotate(-3deg)' }}>{page('1', 'JANVIER', C.green)}<div style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', transform: `translate(${-700 * flip}px, ${300 * flip * flip}px) rotate(${-60 * flip}deg)`, opacity: flip < 1 ? 1 : 0 }}>{page('31', 'DÉCEMBRE', C.red)}</div></div></div>
      ) : null}
      {neuf ? <><Feux from={repare} /><div style={zoom}><div style={{ position: 'absolute', left: 345, top: 690, transform: `translateY(${-Math.abs(Math.sin((t - repare) * 7)) * 34}px)` }}><Perso width={360} mood="content" glow={C.green} /><Chapeau x={190} y={14} scale={0.78} /></div></div></> : null}
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: t >= cher ? (neuf ? 0.7 : 0.35) * (1 - ramp(t, from, 0.22)) : 0 }} />
      <Header>
        <Big key={`a${title.at}`} at={title.at - 0.1} size={112}>{title.top}</Big>
        <Big key={`b${title.at}`} at={title.at + 0.08} size={132} color={neuf ? C.green : C.yellow}>{title.accent}</Big>
      </Header>
    </>
  );
};

/** Carte finale « Bonne année » avec l'appel au message. */
export const BonneAnnee: React.FC<FinProps> = ({ start, accent, badge, city }) => {
  const t = useTime();
  const p = usePop(start, 11);
  const b = usePop(start + 0.25, 11);
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 55%, ${C.blue}99, transparent 66%)` }} />
      <Feux from={start - 0.1} /><Confettis from={start} />
      <div style={{ position: 'absolute', left: 390, top: 745, transform: `scale(${p}) translateY(${-Math.abs(Math.sin((t - start) * 7)) * 30}px)` }}><Perso width={300} mood="content" /><Chapeau x={158} y={12} scale={0.72} /></div>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 1225, padding: '22px 0 28px', borderRadius: 40, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontWeight: 900, textAlign: 'center', transform: `scale(${b})`, boxShadow: '0 24px 60px #000a' }}><div style={{ fontSize: 66, letterSpacing: -2 }}>{badge}</div><div style={{ fontSize: 46 }}>{city}</div></div>
      <Header><Big at={start - 0.05} size={150}>BONNE</Big><Big at={start + 0.08} size={150} color={C.yellow}>{accent}</Big></Header>
    </>
  );
};
