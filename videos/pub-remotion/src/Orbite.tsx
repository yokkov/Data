import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, Img, OffthreadVideo, staticFile } from 'remotion';
import { ramp, useTime } from './lib';

/** Effet orbite : public/<dossier>/{fond.mp4,perso.webm,casse.png,son.wav,anton.woff2}. */
export type OrbiteProps = { duration: number; dossier: string; texte: string; objets: string[]; /** accélérations (s) */ boosts: number[] };

const TAU = Math.PI * 2;
const BLUE = '#2447F5';
/** Angle parcouru : vitesse de croisière + un coup d'accélérateur lissé à chaque boost. */
const angle = (t: number, boosts: number[], speed: number, kick: number) => boosts.reduce((a, b) => a + kick * ramp(t, b, 1.3), t * speed);

type Item = { phi: number; node: React.ReactNode };
/** Moitié avant ou arrière d'un anneau incliné. */
const Anneau: React.FC<{ items: Item[]; front: boolean; cx: number; cy: number; rx: number; ry: number; roll: number; min: number; turn?: boolean }> = ({ items, front, cx, cy, rx, ry, roll, min, turn }) => (
  <div style={{ position: 'absolute', left: cx, top: cy, transform: `rotate(${roll}deg)` }}>
    {items.map(({ phi, node }, i) => {
      const z = Math.cos(phi);
      if ((z >= 0) !== front) return null;
      const s = min + (1 - min) * (z + 1) / 2;
      const face = turn ? Math.sin(phi) * 78 : 0;
      return <div key={i} style={{ position: 'absolute', left: Math.sin(phi) * rx, top: z * ry, transform: `translate(-50%,-50%) perspective(900px) rotateY(${face}deg) scale(${s})`, zIndex: Math.round(z * 100) + 100, filter: `brightness(${0.62 + 0.38 * (z + 1) / 2})${z < -0.2 ? ` blur(${(-z * 2.5).toFixed(1)}px)` : ''}` }}>{node}</div>;
    })}
  </div>
);

export const Orbite: React.FC<OrbiteProps> = ({ duration, dossier, texte, objets, boosts }) => {
  const t = useTime();
  const [handle] = useState(() => delayRender('police'));
  useEffect(() => {
    new FontFace('Anton', `url(${staticFile(`${dossier}/anton.woff2`)})`).load().then((f) => { document.fonts.add(f); continueRender(handle); });
  }, [dossier, handle]);
  const src = (f: string) => staticFile(`${dossier}/${f}`);
  const cam = angle(t, boosts, 0.95, 1.9);
  const pan = Math.sin(cam);
  const push = Math.cos(cam * 0.5);
  const enter = ramp(t, 0.15, 0.7);
  const a1 = -angle(t, boosts, 0.8, 2.6);
  const a2 = angle(t, boosts, 1.25, 3.4);
  const lettres: Item[] = [...texte].map((c, i, l) => ({ phi: a1 + (i / l.length) * TAU, node: <span style={{ fontFamily: 'Anton', fontSize: 158, color: '#fff', WebkitTextStroke: `16px ${BLUE}`, paintOrder: 'stroke fill', whiteSpace: 'pre' }}>{c}</span> }));
  const choses: Item[] = objets.map((o, i) => ({ phi: a2 + (i / objets.length) * TAU, node: o.endsWith('.png') ? <Img src={src(o)} style={{ width: 230, transform: `rotate(${t * 60}deg)`, filter: 'drop-shadow(0 20px 20px #0007)' }} /> : <span style={{ fontSize: 205, display: 'block', transform: `rotate(${Math.sin(t * 2 + i) * 20}deg)`, filter: 'drop-shadow(0 18px 16px #0006)' }}>{o}</span> }));
  const r1 = { items: lettres, cx: 540 - pan * 20, cy: 1370, rx: 620 * (0.6 + 0.4 * enter), ry: 105 * enter, roll: -7 + pan * 5, min: 0.55, turn: true };
  const r2 = { items: choses, cx: 540 - pan * 30, cy: 830, rx: 470 * (0.6 + 0.4 * enter), ry: 500 * (0.6 + 0.4 * enter), roll: 14 + pan * 8, min: 0.45 };
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <OffthreadVideo muted src={src('fond.mp4')} style={{ position: 'absolute', width: 1080, height: 1920, filter: 'blur(5px) brightness(.82)', transform: `perspective(1600px) translateX(${pan * 95}px) rotateY(${pan * 9}deg) scale(${1.32 + 0.05 * push})` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%,#0000 40%,#0a1030aa)' }} />
      <AbsoluteFill style={{ opacity: enter }}><Anneau {...r2} front={false} /><Anneau {...r1} front={false} /></AbsoluteFill>
      <OffthreadVideo muted transparent src={src('perso.webm')} style={{ position: 'absolute', width: 1080, height: 1920, transformOrigin: '50% 75%', transform: `perspective(1500px) translateX(${-pan * 34}px) rotateY(${-pan * 11}deg) scale(${1.13 + 0.05 * push})`, filter: 'drop-shadow(0 0 40px #0008)' }} />
      <AbsoluteFill style={{ opacity: enter }}><Anneau {...r1} front /><Anneau {...r2} front /></AbsoluteFill>
      <AbsoluteFill style={{ background: '#000', opacity: ramp(t, duration - 0.12, 0.12) * 0.6 }} />
      <Audio src={src('son.wav')} />
    </AbsoluteFill>
  );
};
