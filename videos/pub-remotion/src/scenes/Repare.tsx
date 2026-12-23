import React from 'react';
import { Battery, Big, C, DISPLAY, Header, Phone, Plug, ramp, usePop, useTime } from '../lib';

/** Soulagement : la charge repart. */
export const Repare: React.FC<{ start: number; title: string; accent: string }> = ({ start, title, accent }) => {
  const t = useTime();
  const p = usePop(start, 14);
  const lvl = ramp(t, start + 0.15, 0.75);
  const bolt = usePop(start + 0.2, 10);
  const col = lvl < 0.25 ? C.red : lvl < 0.55 ? C.yellow : C.green;
  return (
    <>
      <Header>
        <Big at={start} size={112}>{title}</Big>
        <Big at={start + 0.2} size={112} color={C.green}>{accent}</Big>
      </Header>
      <Plug x={540} y={1345} color={C.yellow} />
      <div style={{ position: 'absolute', left: 540, top: 960, width: 0, height: 0 }}>
        {[0, 0.33, 0.66].map((o) => { const q = (t * 0.9 + o) % 1; return <div key={o} style={{ position: 'absolute', left: -300 - 260 * q, top: -300 - 260 * q, width: 600 + 520 * q, height: 600 + 520 * q, borderRadius: '50%', border: `8px solid ${C.green}`, boxSizing: 'border-box', opacity: (1 - q) * 0.5 * lvl }} />; })}
      </div>
      <div style={{ position: 'absolute', left: 335, top: 540, transform: `scale(${0.88 + 0.12 * p})` }}>
        <Phone width={410} glow={C.green}>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${lvl * 100}%`, background: `linear-gradient(0deg, ${C.green}88, ${C.green}22)` }} />
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34 }}>
            <Battery width={230} level={Math.max(0.04, lvl)} color={col} bolt={bolt} />
            <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 104, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>{Math.max(1, Math.round(lvl * 100))} %</div>
          </div>
        </Phone>
      </div>
    </>
  );
};
