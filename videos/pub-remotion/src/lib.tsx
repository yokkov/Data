import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export const C = {
  bg: '#070B1A', card: '#121A33', line: '#2A3560', text: '#FFFFFF', muted: '#93A0C8',
  yellow: '#FFD60A', blue: '#2E8BFF', red: '#FF3B46', green: '#30D158', dark: '#0B0B14',
} as const;
export const DISPLAY = "'Inter Display', InterDisplay, Inter, sans-serif";

export const useTime = (): number => useCurrentFrame() / useVideoConfig().fps;

/** Ressort 0→1 qui démarre à l'instant `at` (secondes). */
export const usePop = (at: number, damping = 14): number => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  return spring({ frame: frame - Math.round(at * fps), fps, config: { damping, mass: 0.7, stiffness: 160 } });
};

/** Pseudo-hasard stable 0→1 (même valeur à chaque image). */
export const hash = (i: number, seed = 1): number => {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Progression adoucie 0→1. */
export const ramp = (t: number, from: number, dur: number): number => {
  const x = interpolate(t, [from, from + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return x * x * (3 - 2 * x);
};

const MAX_TITLE_WIDTH = 940;
const CHAR_RATIO = 0.61; // largeur moyenne d'une capitale / taille de police

/** Réduit la police pour qu'un titre tienne toujours sur une ligne. */
const fit = (node: React.ReactNode, size: number): number =>
  typeof node === 'string' ? Math.min(size, MAX_TITLE_WIDTH / (CHAR_RATIO * node.length)) : size;

export const Big: React.FC<{ at: number; size?: number; color?: string; children: React.ReactNode }> = ({ at, size = 104, color = C.text, children }) => {
  const p = usePop(at);
  return (
    <div style={{ opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * 60}px) scale(${0.8 + 0.2 * p})`, fontFamily: DISPLAY, fontWeight: 900, fontSize: fit(children, size), lineHeight: 1.04, letterSpacing: -2, color, textAlign: 'center', whiteSpace: 'nowrap' }}>
      {children}
    </div>
  );
};

export const Header: React.FC<{ top?: number; children: React.ReactNode }> = ({ top = 230, children }) => (
  <div style={{ position: 'absolute', top, left: 40, right: 40 }}>{children}</div>
);

/** Pile batterie : niveau 0→1. */
export const Battery: React.FC<{ width: number; level: number; color: string; bolt?: number }> = ({ width, level, color, bolt = 0 }) => (
  <svg width={width} height={width * 0.5} viewBox="0 0 200 100" style={{ overflow: 'visible' }}>
    <rect x="4" y="4" width="176" height="92" rx="24" fill="none" stroke="#fff" strokeWidth="7" />
    <rect x="186" y="34" width="11" height="32" rx="5" fill="#fff" />
    <rect x="15" y="15" width={Math.max(10, 154 * level)} height="70" rx={Math.min(14, Math.max(5, 77 * level))} fill={color} />
    <path d="M104 16 L70 56 L92 56 L84 86 L118 44 L96 44 Z" fill="#fff" stroke={C.dark} strokeWidth="4" strokeLinejoin="round" opacity={bolt} transform={`translate(${94 * (1 - bolt)} ${50 * (1 - bolt)}) scale(${bolt})`} />
  </svg>
);

/** Téléphone générique, sans logo. */
export const Phone: React.FC<{ width: number; glow: string; children?: React.ReactNode }> = ({ width, glow, children }) => (
  <div style={{ width, height: width * 2.02, borderRadius: width * 0.17, padding: width * 0.03, background: 'linear-gradient(120deg,#c9d2e8,#59627d 25%,#2a3048 60%,#aab4d0)', boxShadow: `0 40px 90px #000a, 0 0 110px ${glow}66`, boxSizing: 'border-box' }}>
    <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: width * 0.145, overflow: 'hidden', background: '#05060c' }}>
      {children}
      <div style={{ position: 'absolute', top: width * 0.045, left: '50%', marginLeft: -width * 0.14, width: width * 0.28, height: width * 0.075, borderRadius: 99, background: '#000', border: '1px solid #222' }} />
    </div>
  </div>
);

/** Fiche de câble, pointe en haut (0,0 = pointe). */
export const Plug: React.FC<{ x: number; y: number; color: string; length?: number; scale?: number }> = ({ x, y, color, length = 900, scale = 1 }) => (
  <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
    <div style={{ position: 'absolute', left: -34, top: 0, width: 68, height: 50, borderRadius: '14px 14px 0 0', background: 'linear-gradient(90deg,#8b93a8,#f2f5ff 40%,#8b93a8)' }} />
    <div style={{ position: 'absolute', left: -58, top: 46, width: 116, height: 150, borderRadius: 26, background: `linear-gradient(90deg,#0004,#fff3 35%,#0005), ${color}` }} />
    <div style={{ position: 'absolute', left: -19, top: 190, width: 38, height: length, borderRadius: 19, background: `linear-gradient(90deg,#0005,#fff3 35%,#0006), ${color}` }} />
  </div>
);
