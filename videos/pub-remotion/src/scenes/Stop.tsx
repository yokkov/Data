import React from 'react';
import { Big, C, Header, Phone, ramp, usePop, useTime } from '../lib';

/** Coup d'arrêt : « ne rachète pas tout de suite ». */
export const Stop: React.FC<{ start: number; title: string; text: string }> = ({ start, title, text }) => {
  const t = useTime();
  const box = usePop(start + 0.1, 13);
  const bar = ramp(t, start + 0.5, 0.25);
  return (
    <>
      <Header>
        <Big at={start} size={176} color={C.yellow}>{title}</Big>
        <Big at={start + 0.4} size={76}>{text}</Big>
      </Header>
      <div style={{ position: 'absolute', left: 360, top: 640, transform: `scale(${0.6 + 0.4 * box}) rotate(${(1 - box) * 20 + 5}deg)`, opacity: Math.min(1, box * 2), filter: `grayscale(${bar * 0.9}) brightness(${1 - bar * 0.45})` }}>
        <Phone width={360} glow={C.blue}>
          <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(150deg, ${C.blue}, #8a4dff 60%, #ff8a3d)` }} />
        </Phone>
      </div>
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
        <circle cx="540" cy="1003" r="330" fill="none" stroke={C.red} strokeWidth="44" strokeDasharray={2074} strokeDashoffset={2074 * (1 - bar)} transform="rotate(-90 540 1003)" />
        <line x1={307} y1={770} x2={307 + 466 * bar} y2={770 + 466 * bar} stroke={C.red} strokeWidth="44" opacity={bar > 0 ? 1 : 0} />
      </svg>
    </>
  );
};
