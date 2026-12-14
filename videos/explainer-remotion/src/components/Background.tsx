import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C } from '../theme';
import { useVoiceTime } from '../anim';

/** Fond sombre avec deux halos colorés qui dérivent lentement. */
export const Background: React.FC = () => {
  const t = useVoiceTime();
  const blob = (x: number, y: number, color: string, size: number) => (
    <div style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: '50%', background: color, opacity: 0.16, filter: 'blur(140px)' }} />
  );
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      {blob(250 + 120 * Math.sin(t * 0.25), 500 + 160 * Math.cos(t * 0.2), C.blue, 900)}
      {blob(850 + 120 * Math.cos(t * 0.22), 1300 + 180 * Math.sin(t * 0.18), C.violet, 900)}
      {blob(540, 1900 + 60 * Math.sin(t * 0.3), C.green, 700)}
    </AbsoluteFill>
  );
};
