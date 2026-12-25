import React from 'react';
import { C, Phone, ramp, useTime } from './lib';

export type Mood = 'content' | 'triste' | 'peur' | 'ko' | 'eteint';

const CRACKS = ['M60 420 L20 330 L0 300', 'M60 420 L130 340 L170 230 L260 170', 'M60 420 L150 440 L230 400 L300 410', 'M60 420 L90 520 L70 620', 'M60 420 L0 470', 'M130 340 L110 240 L140 120', 'M150 440 L210 540 L200 620', 'M170 230 L250 280 L300 270'];

/** Téléphone à visage : le personnage à qui il arrive des malheurs. `crackAt` : instant de la casse. */
export const Perso: React.FC<{ width: number; mood: Mood; crackAt?: number; glow?: string }> = ({ width, mood, crackAt, glow = C.blue }) => {
  const t = useTime();
  const crack = crackAt === undefined ? 0 : ramp(t, crackAt, 0.18);
  const blink = mood === 'content' && t % 2.4 > 2.28 ? 0.1 : 1;
  const tremble = mood === 'peur' ? Math.sin(t * 60) * 2.5 : 0;
  const on = mood !== 'eteint';
  return (
    <Phone width={width} glow={mood === 'ko' ? C.red : glow}>
      <div style={{ position: 'absolute', inset: 0, background: on ? (mood === 'ko' ? 'linear-gradient(160deg,#7a1622,#2a0a18)' : 'linear-gradient(160deg,#2e8bff,#6a4dff 70%,#ff8a5c)') : '#030409' }} />
      <svg viewBox="0 0 300 620" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        {on ? (
          <g transform={`translate(${tremble} 0)`} stroke="#fff" strokeLinecap="round" fill="none">
            {mood === 'ko' ? [95, 205].map((x) => <path key={x} d={`M${x - 24} 236 l48 48 M${x + 24} 236 l-48 48`} strokeWidth="15" />) : [95, 205].map((x) => (
              <g key={x} stroke="none"><ellipse cx={x} cy="260" rx={mood === 'peur' ? 36 : 26} ry={(mood === 'peur' ? 42 : 32) * blink} fill="#fff" /><circle cx={x} cy={mood === 'peur' ? 266 : 260} r={(mood === 'peur' ? 13 : 17) * blink} fill="#0b0b14" /></g>
            ))}
            {mood === 'content' ? <path d="M95 340 Q150 405 205 340" strokeWidth="15" /> : null}
            {mood === 'triste' ? <><path d="M100 384 Q150 330 200 384" strokeWidth="15" /><path d="M62 206 L118 184 M238 206 L182 184" strokeWidth="11" /><path d={`M95 ${300 + ((t * 60) % 90)} q-13 24 0 32 q13 -8 0 -32`} fill="#bfe6ff" stroke="none" /></> : null}
            {mood === 'peur' ? <><ellipse cx="150" cy="372" rx="26" ry="34" fill="#0b0b14" stroke="none" /><path d="M58 196 L118 178 M242 196 L182 178" strokeWidth="11" /></> : null}
            {mood === 'ko' ? <path d="M95 380 q14 -26 28 0 t28 0 t28 0 t28 0" strokeWidth="13" /> : null}
          </g>
        ) : (
          <g stroke={C.muted} strokeWidth="13" strokeLinecap="round" fill="none"><path d="M122 288 a44 44 0 1 0 56 0" /><path d="M150 262 v48" /></g>
        )}
        {crack > 0 ? CRACKS.map((d, i) => <path key={d} d={d} fill="none" stroke="#fff" strokeWidth={i < 4 ? 4 : 2.5} strokeDasharray="420" strokeDashoffset={420 * (1 - crack)} />) : null}
      </svg>
    </Phone>
  );
};

/** Éclats projetés depuis un point au moment du choc. */
export const Eclats: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const u = useTime() - at;
  if (u < 0 || u > 1.2) return null;
  return (
    <>
      {Array.from({ length: 22 }, (_, i) => {
        const a = -Math.PI * (0.04 + (0.92 * i) / 21);
        const v = 520 + ((i * 197) % 480);
        return <div key={i} style={{ position: 'absolute', left: x + Math.cos(a) * v * u, top: y + Math.sin(a) * v * u + 1300 * u * u, width: 14 + ((i * 7) % 20), height: 10 + ((i * 5) % 16), background: i % 4 ? '#e8f2ff' : C.yellow, clipPath: 'polygon(0 0,100% 30%,55% 100%)', transform: `rotate(${i * 50 + u * 700}deg)`, opacity: 1 - u / 1.2 }} />;
      })}
    </>
  );
};
