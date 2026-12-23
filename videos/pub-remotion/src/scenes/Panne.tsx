import React from 'react';
import { Battery, Big, C, DISPLAY, Header, Phone, Plug, usePop, useTime } from '../lib';

/** Accroche : téléphone branché qui reste à 1 %. */
export const Panne: React.FC<{ start: number; title: string; accent: string }> = ({ start, title, accent }) => {
  const t = useTime() - start;
  const p = usePop(start - 0.25, 13);
  const plug = usePop(start + 0.15, 16);
  const blink = 0.55 + 0.45 * Math.cos(t * 14);
  return (
    <>
      <Header>
        <Big at={start - 0.5} size={112}>{title}</Big>
        <Big at={start - 0.4} size={112} color={C.red}>{accent}</Big>
      </Header>
      <Plug x={540} y={1330 + (1 - plug) * 260} color={C.blue} />
      <div style={{ position: 'absolute', left: 335, top: 540, transform: `translateY(${(1 - p) * 500}px) rotate(${(1 - p) * -14 - 2 + t}deg)` }}>
        <Phone width={410} glow={C.red}>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34, background: 'radial-gradient(circle at 50% 50%, #4a0d16, #05060c 70%)' }}>
            <div style={{ opacity: blink }}><Battery width={210} level={0.04} color={C.red} /></div>
            <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 104, color: C.red }}>1 %</div>
          </div>
        </Phone>
      </div>
    </>
  );
};
