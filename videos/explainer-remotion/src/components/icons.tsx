import React from 'react';

type P = { size?: number; color: string };

export const IconContrast: React.FC<P> = ({ size = 56, color }) => (
  <svg width={size} height={size} viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="none" stroke={color} strokeWidth="4" /><path d="M24 5a19 19 0 0 1 0 38z" fill={color} /></svg>
);
export const IconLayers: React.FC<P> = ({ size = 56, color }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth="4" strokeLinejoin="round"><path d="M24 6 4 16l20 10 20-10z" /><path d="m4 25 20 10 20-10" /><path d="m4 34 20 10 20-10" /></svg>
);
export const IconBattery: React.FC<P> = ({ size = 56, color }) => (
  <svg width={size} height={size} viewBox="0 0 48 48"><rect x="4" y="14" width="36" height="20" rx="5" fill="none" stroke={color} strokeWidth="4" /><rect x="41" y="20" width="4" height="8" rx="2" fill={color} /><rect x="9" y="19" width="18" height="10" rx="2" fill={color} /></svg>
);
export const IconEuro: React.FC<P> = ({ size = 56, color }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"><path d="M36 12a15 15 0 1 0 0 24" /><path d="M8 21h20M8 28h18" /></svg>
);
export const IconSunAuto: React.FC<P> = ({ size = 56, color }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round">
    <circle cx="24" cy="24" r="9" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <line key={a} x1={24 + 14 * Math.cos((a * Math.PI) / 180)} y1={24 + 14 * Math.sin((a * Math.PI) / 180)} x2={24 + 20 * Math.cos((a * Math.PI) / 180)} y2={24 + 20 * Math.sin((a * Math.PI) / 180)} />
    ))}
  </svg>
);
export const IconMoon: React.FC<P> = ({ size = 56, color }) => (
  <svg width={size} height={size} viewBox="0 0 48 48"><path d="M30 6a18 18 0 1 0 12 26A15 15 0 0 1 30 6z" fill={color} /></svg>
);
export const Check: React.FC<{ size?: number; color: string; progress: number }> = ({ size = 44, color, progress }) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <circle cx="24" cy="24" r="22" fill={color} opacity={Math.min(1, progress * 2)} />
    <path d="M13 25l7 7 15-16" fill="none" stroke="#0A0A0C" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="40" strokeDashoffset={40 * (1 - progress)} />
  </svg>
);
