import React from 'react';
import { C, DISPLAY, FONT } from '../theme';
import { enter, usePop } from '../anim';

export const Kicker: React.FC<{ n: string; label: string; color: string; at: number }> = ({ n, label, color, at }) => {
  const p = usePop(at);
  return (
    <div style={{ ...enter(p, 20), display: 'flex', alignItems: 'center', gap: 16, fontFamily: FONT, fontWeight: 700, fontSize: 30, letterSpacing: 3, color }}>
      <span style={{ background: color, color: C.bg, borderRadius: 12, padding: '6px 14px', fontFamily: DISPLAY, fontWeight: 900 }}>{n}</span>
      {label}
    </div>
  );
};

export const Title: React.FC<{ at: number; children: React.ReactNode; size?: number }> = ({ at, children, size = 78 }) => {
  const p = usePop(at + 0.1);
  return (
    <div style={{ ...enter(p, 40), fontFamily: DISPLAY, fontWeight: 900, fontSize: size, lineHeight: 1.05, color: C.text, letterSpacing: -1.5, marginTop: 18 }}>
      {children}
    </div>
  );
};

export const Grad: React.FC<{ from?: string; to?: string; children: React.ReactNode }> = ({ from = C.blue, to = C.violet, children }) => (
  <span style={{ background: `linear-gradient(90deg, ${from}, ${to})`, WebkitBackgroundClip: 'text', color: 'transparent' }}>{children}</span>
);

export const Card: React.FC<{ style?: React.CSSProperties; accent?: string; children: React.ReactNode }> = ({ style, accent, children }) => (
  <div
    style={{
      background: C.card,
      borderRadius: 36,
      border: `2px solid ${accent ? `${accent}55` : C.line}`,
      boxShadow: accent ? `0 0 60px ${accent}22` : '0 20px 60px #0008',
      padding: 36,
      fontFamily: FONT,
      color: C.text,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Chip: React.FC<{ color: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ color, children, style }) => (
  <span
    style={{
      display: 'inline-flex', alignItems: 'center', gap: 10, padding: '10px 20px', borderRadius: 999,
      background: `${color}22`, color, fontFamily: FONT, fontWeight: 700, fontSize: 30, ...style,
    }}
  >
    {children}
  </span>
);

/** Zone de contenu commune : en-tête en haut, visuel au milieu, sous-titres réservés en bas. */
export const Stage: React.FC<{ header: React.ReactNode; children: React.ReactNode }> = ({ header, children }) => (
  <div style={{ position: 'absolute', inset: 0, padding: '150px 70px 0' }}>
    <div style={{ height: 330 }}>{header}</div>
    <div style={{ position: 'absolute', left: 70, right: 70, top: 500, height: 1060 }}>{children}</div>
  </div>
);
