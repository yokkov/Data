import React from 'react';
import { C } from '../theme';

/** Smartphone générique (aucun logo), avec écran personnalisable et fissures optionnelles. */
export const Phone: React.FC<{ width: number; crack?: number; screen?: React.ReactNode; glow?: string }> = ({ width, crack = 0, screen, glow }) => {
  const h = width * 2.06;
  const r = width * 0.16;
  const cracks = [
    'M120 260 L60 200 L20 215', 'M120 260 L190 170 L230 120 L270 100', 'M120 260 L150 360 L130 450 L160 560',
    'M120 260 L40 330 L10 400', 'M120 260 L230 290 L290 330', 'M190 170 L170 90 L190 20', 'M150 360 L240 420',
  ];
  return (
    <div style={{ width, height: h, position: 'relative', filter: glow ? `drop-shadow(0 0 50px ${glow}66)` : undefined }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: r, background: 'linear-gradient(145deg,#3a3a44,#16161c)', padding: width * 0.035 }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: r * 0.8, overflow: 'hidden', background: '#000' }}>
          {screen}
          <svg viewBox="0 0 300 620" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
            {cracks.map((d, i) => (
              <path key={i} d={d} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={i < 3 ? 2.4 : 1.6} strokeDasharray="400" strokeDashoffset={400 * (1 - Math.min(1, Math.max(0, crack * 1.4 - i * 0.06)))} />
            ))}
          </svg>
          <div style={{ position: 'absolute', top: width * 0.05, left: '50%', transform: 'translateX(-50%)', width: width * 0.3, height: width * 0.085, borderRadius: 99, background: '#000', border: `1px solid ${C.line}` }} />
        </div>
      </div>
    </div>
  );
};
