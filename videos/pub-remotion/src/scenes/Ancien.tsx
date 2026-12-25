import React from 'react';
import { Battery, Big, C, DISPLAY, Header, ramp, usePop, useTime } from '../lib';
import { Mood, Perso } from '../Perso';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'ancien' }>;

const Cadeau: React.FC<{ at: number; openAt: number }> = ({ at, openAt }) => {
  const t = useTime();
  const p = usePop(at, 13);
  const o = usePop(openAt, 11);
  return (
    <div style={{ position: 'absolute', left: 590, top: 1010, width: 400, height: 400, transform: `translateX(${(1 - p) * 700}px)` }}>
      <div style={{ position: 'absolute', left: 75, top: 110 - 480 * o, transform: `rotate(${Math.sin(t * 4) * 4 * o}deg)`, opacity: Math.min(1, o * 4) }}>
        <Perso width={250} mood="content" glow={C.yellow} />
      </div>
      <div style={{ position: 'absolute', left: 0, top: 110, width: 400, height: 290, borderRadius: 18, background: 'linear-gradient(100deg,#e02a3a,#a3121f)' }} />
      <div style={{ position: 'absolute', left: 165, top: 110, width: 70, height: 290, background: C.yellow }} />
      <div style={{ position: 'absolute', left: -20, top: 40, width: 440, height: 90, transformOrigin: '100% 100%', transform: `translate(${o * 60}px, ${-o * 20}px) rotate(${o * 74}deg)` }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: 16, background: '#f04050' }} />
        <div style={{ position: 'absolute', left: 185, top: 0, width: 70, height: 90, background: C.yellow }} />
        <svg width="200" height="100" style={{ position: 'absolute', left: 120, top: -88 }}><path d="M100 92 Q10 80 26 26 Q60 0 100 92 Q140 0 174 26 Q190 80 100 92" fill="none" stroke={C.yellow} strokeWidth="20" strokeLinejoin="round" /></svg>
      </div>
    </div>
  );
};

const Poubelle: React.FC<{ y: number }> = ({ y }) => (
  <svg width="560" height="460" viewBox="0 0 560 460" style={{ position: 'absolute', left: 260, top: 1130 + y }}>
    <path d="M30 60 H530 L480 460 H80 Z" fill="#46506e" />
    {[150, 235, 325, 410].map((x) => <path key={x} d={`M${x} 110 L${x + (280 - x) * 0.12} 440`} stroke="#2c3450" strokeWidth="18" strokeLinecap="round" />)}
    <rect x="6" y="20" width="548" height="62" rx="28" fill="#66718f" />
  </svg>
);

const Carte: React.FC<{ at: number; icon: string; text: string; left: number }> = ({ at, icon, text, left }) => {
  const p = usePop(at, 11);
  return (
    <div style={{ position: 'absolute', left, top: 1120, width: 420, padding: '26px 0 30px', borderRadius: 44, background: '#fff', textAlign: 'center', transform: `scale(${p}) rotate(${left < 300 ? -4 : 4}deg)`, boxShadow: '0 30px 60px #0009' }}>
      <div style={{ fontSize: 130, lineHeight: 1.15 }}>{icon}</div>
      <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 50, color: C.dark, whiteSpace: 'nowrap' }}>{text}</div>
    </div>
  );
};

/** Le vieux téléphone supplie qu'on le répare, puis reprend vie. */
export const Ancien: React.FC<Props> = ({ start, titles, cues, uses }) => {
  const t = useTime();
  const { gift, open, bin, screen, battery, fixed, use } = cues;
  const intro = usePop(start - 0.35, 13);
  const side = ramp(t, gift, 0.35) * (1 - ramp(t, bin - 0.12, 0.3));
  const over = ramp(t, bin - 0.12, 0.3) * (1 - ramp(t, screen - 0.12, 0.3));
  const zoom = ramp(t, screen - 0.12, 0.3);
  const small = ramp(t, use - 0.12, 0.3);
  const healed = t >= fixed;
  const heal = usePop(fixed, 9);
  const mood: Mood = healed ? 'content' : t >= bin && t < screen ? 'peur' : 'triste';
  const title = [...titles].reverse().find((x) => t >= x.at - 0.05) ?? titles[0];
  const lvl = healed ? ramp(t, fixed, 0.6) : 0.05;
  const batt = usePop(battery, 12);
  const hop = healed ? Math.abs(Math.sin((t - fixed) * 7)) * 40 * Math.max(0, 1 - (t - fixed) * 0.9) : 0;
  const x = 340 - 240 * side;
  const y = 650 + 90 * side - 60 * over - 60 * small - hop + Math.sin(t * 2) * 6;
  const size = (0.6 + 0.4 * intro) * (1 - 0.12 * side - 0.12 * over + 0.04 * zoom - 0.3 * small);
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 55%, ${C.green}66, transparent 60%)`, opacity: healed ? 1 : 0 }} />
      {t >= gift - 0.1 && t < bin + 0.2 ? <div style={{ opacity: 1 - ramp(t, bin - 0.12, 0.25) }}><Cadeau at={gift} openAt={open} /></div> : null}
      <div style={{ position: 'absolute', left: x, top: y, transformOrigin: '50% 40%', transform: `scale(${size}) rotate(${healed ? Math.sin(t * 6) * 3 : -5 * side + 12 * over * Math.sin(t * 7) - 3 * (1 - side)}deg)` }}>
        <Perso width={400} mood={mood} crackAt={healed ? undefined : -1} glow={healed ? C.green : C.blue} />
      </div>
      {over > 0 ? <Poubelle y={(1 - over) * 800} /> : null}
      <div style={{ position: 'absolute', left: 660, top: 1230, transform: `scale(${batt * (1 - small)}) rotate(6deg)`, padding: '34px 44px', borderRadius: 40, background: C.dark, border: `6px solid ${healed ? C.green : C.red}` }}>
        <Battery width={210} level={Math.max(0.05, lvl)} color={healed ? C.green : C.red} bolt={healed ? Math.min(1, heal) : 0} />
      </div>
      {uses.map((u, i) => <Carte key={u.text} {...u} left={i ? 575 : 85} />)}
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: healed ? 0.7 * (1 - ramp(t, fixed, 0.25)) : 0 }} />
      <Header>
        <Big key={`a${title.at}`} at={title.at - 0.1} size={112}>{title.top}</Big>
        <Big key={`b${title.at}`} at={title.at + 0.1} size={132} color={healed ? C.green : C.yellow}>{title.accent}</Big>
      </Header>
    </>
  );
};
