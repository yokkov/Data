import React from 'react';
import { Big, C, Header, hash, ramp, usePop, useTime } from '../lib';
import { Perso } from '../Perso';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'fete' }>;
const BULBS = [C.red, C.yellow, C.green, C.blue, '#ff8a3d'];

export const Neige: React.FC = () => {
  const t = useTime();
  return (
    <>
      {Array.from({ length: 60 }, (_, i) => {
        const r = 4 + ((i * 13) % 9);
        const y = hash(i) * 2000 + t * (70 + r * 16);
        return <div key={i} style={{ position: 'absolute', left: hash(i, 2) * 1080 + 26 * Math.sin(t * 1.2 + i), top: (y % 2000) - 40, width: r * 2, height: r * 2, borderRadius: r, background: '#fff', opacity: 0.18 + r * 0.035 }} />;
      })}
    </>
  );
};

export const Guirlande: React.FC = () => {
  const t = useTime();
  const y = (x: number) => 70 + 62 * Math.sin((((x % 360) / 360) * Math.PI));
  const pts = Array.from({ length: 109 }, (_, i) => `${i * 10},${y(i * 10)}`).join(' ');
  return (
    <svg width="1080" height="260" style={{ position: 'absolute', left: 0, top: 0 }}>
      <polyline points={pts} fill="none" stroke="#1f3d2b" strokeWidth="8" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = 45 + i * 90;
        const lit = Math.sin(t * 5 + i * 2.1) > -0.35;
        const c = BULBS[i % BULBS.length];
        return <g key={i} opacity={lit ? 1 : 0.35}><circle cx={x} cy={y(x) + 34} r={lit ? 40 : 0} fill={c} opacity=".22" /><rect x={x - 8} y={y(x)} width="16" height="16" rx="4" fill="#9aa3bd" /><ellipse cx={x} cy={y(x) + 34} rx="16" ry="22" fill={c} /></g>;
      })}
    </svg>
  );
};

const Bonnet: React.FC<{ swing: number }> = ({ swing }) => (
  <svg width="520" height="330" viewBox="0 0 520 330" style={{ position: 'absolute', left: -55, top: -215, overflow: 'visible' }}>
    <path d={`M70 262 Q110 60 270 40 Q400 40 ${470 + swing} ${190 + swing * 0.3} Q400 130 380 140 Q440 200 450 262 Z`} fill="#d81f2f" />
    <path d="M70 262 Q110 60 270 40 Q170 110 160 262 Z" fill="#fff2" />
    <circle cx={474 + swing} cy={200 + swing * 0.3} r="40" fill="#fff" />
    <rect x="42" y="232" width="436" height="76" rx="38" fill="#fff" />
  </svg>
);

/** Ouverture de fête, puis alerte. */
export const Fete: React.FC<Props> = ({ start, title, accent, alertAt, alert, alertText }) => {
  const t = useTime();
  const p = usePop(start - 0.3, 12);
  const alerted = t >= alertAt;
  const jump = alerted ? Math.abs(Math.sin((t - alertAt) * 16)) * 60 * Math.max(0, 1 - (t - alertAt) * 1.8) : 0;
  return (
    <>
      <Header>
        {alerted ? (
          <>
            <Big at={alertAt} size={190} color={C.yellow}>{alert}</Big>
            <Big at={alertAt + 0.35} size={92}>{alertText}</Big>
          </>
        ) : (
          <>
            <Big at={start - 0.5} size={108}>{title}</Big>
            <Big at={start - 0.4} size={148} color={C.yellow}>{accent}</Big>
          </>
        )}
      </Header>
      <div style={{ position: 'absolute', left: 340, top: 740 - jump, transform: `scale(${0.6 + 0.4 * p}) rotate(${Math.sin(t * 5) * (alerted ? 1 : 4)}deg)`, transformOrigin: '50% 90%' }}>
        <Perso width={400} mood={alerted ? 'peur' : 'content'} glow={alerted ? C.red : C.yellow} />
        <Bonnet swing={16 * Math.sin(t * 5 + 1)} />
      </div>
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: alerted ? 0.5 * (1 - ramp(t, alertAt, 0.22)) : 0 }} />
    </>
  );
};
