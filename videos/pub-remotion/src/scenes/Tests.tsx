import React from 'react';
import { Battery, Big, C, DISPLAY, Header, Plug, ramp, usePop, useTime } from '../lib';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'tests' }>;
const PORT_Y = 960;

export const Step: React.FC<{ n: number; at: number; current: boolean; failAt: number }> = ({ n, at, current, failAt }) => {
  const p = usePop(at);
  const f = usePop(failAt + (n - 1) * 0.08, 10);
  const failed = f > 0.05;
  const on = p > 0.05;
  return (
    <div style={{ width: 96, height: 96, borderRadius: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${(current && !failed ? 1.12 : 0.9) + (failed ? 0.25 * f : 0)})`, background: failed ? C.red : on ? C.yellow : C.card, border: `4px solid ${failed ? C.red : on ? C.yellow : C.line}`, color: failed ? '#fff' : on ? C.dark : C.muted, fontFamily: DISPLAY, fontWeight: 900, fontSize: 54 }}>
      {failed ? '✕' : n}
    </div>
  );
};

/** Bas du téléphone en gros plan, prise au centre. */
const PhoneBottom: React.FC<{ failed: boolean }> = ({ failed }) => (
  <div style={{ position: 'absolute', left: 190, top: 560, width: 700, height: 400, overflow: 'hidden', borderRadius: '0 0 110px 110px' }}>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 900, borderRadius: 110, background: 'linear-gradient(100deg,#c9d2e8,#59627d 20%,#2a3048 60%,#aab4d0)' }} />
    <div style={{ position: 'absolute', left: 22, right: 22, bottom: 64, height: 900, borderRadius: 88, background: failed ? 'radial-gradient(circle at 50% 80%, #5a1019, #05060c 75%)' : 'radial-gradient(circle at 50% 80%, #14275c, #05060c 75%)' }} />
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 150, display: 'flex', justifyContent: 'center' }}>
      <Battery width={220} level={0.04} color={C.red} />
    </div>
    <div style={{ position: 'absolute', left: 285, bottom: 14, width: 130, height: 34, borderRadius: 17, background: '#05060c', boxShadow: 'inset 0 4px 8px #000, 0 1px 0 #fff6' }} />
    {[0, 1, 2, 3].map((i) => [95 + i * 42, 480 + i * 42].map((x) => <div key={x} style={{ position: 'absolute', left: x, bottom: 22, width: 18, height: 18, borderRadius: 9, background: '#05060c' }} />))}
  </div>
);

const Cable: React.FC<{ at: number; end: number }> = ({ at, end }) => {
  const t = useTime();
  const out = ramp(t, at + 0.35, 0.3);
  const inn = usePop(at + 0.75, 15);
  const gone = ramp(t, end - 0.05, 0.2);
  return (
    <>
      <Plug x={540 - out * 700} y={PORT_Y - 30 + ramp(t, at + 0.2, 0.2) * 130} color="#7d879f" />
      <Plug x={540 + (1 - Math.min(1, inn * 1.02)) * 700} y={PORT_Y - 30 + (1 - ramp(t, at + 1.15, 0.2)) * 130 + gone * 900} color={C.yellow} />
    </>
  );
};

const Brick: React.FC<{ x: number; color: string }> = ({ x, color }) => (
  <div style={{ position: 'absolute', left: x - 120, top: 1190 }}>
    <div style={{ position: 'absolute', left: 62, top: 205, width: 22, height: 70, borderRadius: 8, background: '#c9d2e8' }} />
    <div style={{ position: 'absolute', left: 156, top: 205, width: 22, height: 70, borderRadius: 8, background: '#c9d2e8' }} />
    <div style={{ width: 240, height: 215, borderRadius: 44, background: `linear-gradient(110deg,#fff4,#0000 40%,#0005), ${color}` }} />
    <div style={{ position: 'absolute', left: 80, top: 12, width: 80, height: 22, borderRadius: 11, background: '#05060c' }} />
  </div>
);

const Chargeur: React.FC<{ at: number; end: number }> = ({ at, end }) => {
  const t = useTime();
  const cable = ramp(t, at, 0.25);
  const out = ramp(t, at + 0.45, 0.3);
  const inn = usePop(at + 0.72, 14);
  const gone = ramp(t, end - 0.05, 0.2) * 900;
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translateY(${(1 - cable) * 700 + gone}px)` }}>
      <Plug x={540} y={PORT_Y - 30} color="#dfe5f7" length={70} />
      <Brick x={540 - out * 760} color="#7d879f" />
      <Brick x={540 + (1 - inn) * 760} color={C.yellow} />
    </div>
  );
};

const DUST = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 73) % 250) - 125, y: ((i * 41) % 60) - 30, r: 5 + ((i * 7) % 11), d: (i * 1.7) % 6.28 }));

const Poussiere: React.FC<{ at: number }> = ({ at }) => {
  const t = useTime();
  const p = usePop(at + 0.15, 14);
  return (
    <div style={{ position: 'absolute', left: 540 + (1 - p) * 500, top: 1060 + (1 - p) * 400 }}>
      <div style={{ position: 'absolute', left: 150, top: 165, width: 58, height: 250, borderRadius: 29, background: `linear-gradient(90deg,#fff5,#0000,#0006), ${C.yellow}`, transform: 'rotate(-42deg)', transformOrigin: '29px 0' }} />
      <svg width="500" height="500" viewBox="-250 -250 500 500" style={{ position: 'absolute', left: -250, top: -250, filter: 'drop-shadow(0 30px 50px #000a)' }}>
        <defs><clipPath id="loupe"><circle r="215" /></clipPath></defs>
        <circle r="215" fill="#59627d" />
        <g clipPath="url(#loupe)">
          <rect x="-190" y="-62" width="380" height="124" rx="62" fill="#05060c" stroke="#c9d2e8" strokeWidth="8" />
          <rect x="-120" y="-10" width="240" height="20" rx="8" fill="#39415c" />
          {DUST.map((d, i) => <ellipse key={i} cx={d.x + 5 * Math.sin(t * 2 + d.d)} cy={d.y + 4 * Math.cos(t * 2.4 + d.d)} rx={d.r * 1.3} ry={d.r} fill={i % 3 ? '#a99b86' : '#d8cbb4'} opacity={Math.min(1, p * 1.2)} />)}
        </g>
        <circle r="215" fill="none" stroke={C.yellow} strokeWidth="26" />
        <path d="M-150 -90 A 175 175 0 0 1 -40 -168" stroke="#fff" strokeOpacity=".7" strokeWidth="16" strokeLinecap="round" fill="none" />
      </svg>
    </div>
  );
};

export const Tests: React.FC<Props> = ({ start, items, failAt, failText }) => {
  const t = useTime();
  const idx = items.reduce((k, it, i) => (t >= it.at - 0.1 ? i : k), 0);
  const failed = t >= failAt;
  const phone = usePop(start, 16);
  const shake = failed ? Math.sin((t - failAt) * 55) * 14 * Math.max(0, 1 - (t - failAt) * 2.6) : 0;
  const end = (i: number) => items[i + 1]?.at ?? failAt;
  return (
    <>
      <Header top={210}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 34, marginBottom: 34 }}>
          {items.map((it, i) => <Step key={i} n={i + 1} at={it.at} current={i === idx} failAt={failAt} />)}
        </div>
        {failed ? <Big at={failAt} size={112} color={C.red}>{failText}</Big> : <Big key={idx} at={items[idx].at} size={104}>{items[idx].label}</Big>}
      </Header>
      <div style={{ position: 'absolute', inset: 0, transform: `translate(${shake}px, ${(1 - phone) * -300}px)` }}>
        {items.map((it, i) => {
          if (i !== idx) return null;
          if (it.kind === 'cable') return <Cable key={i} at={it.at} end={end(i)} />;
          if (it.kind === 'chargeur') return <Chargeur key={i} at={it.at} end={end(i)} />;
          return null;
        })}
        <PhoneBottom failed={failed} />
        {items[idx].kind === 'poussiere' ? <Poussiere at={items[idx].at} /> : null}
      </div>
    </>
  );
};
