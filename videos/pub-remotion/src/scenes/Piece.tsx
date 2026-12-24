import React from 'react';
import { Img, staticFile } from 'remotion';
import { Big, C, Header, ramp, usePop, useTime } from '../lib';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'piece' }>;
const W = 800;
const H = 960;

/** Vraies photos en éventail, puis zoom sur la pièce centrale. */
export const Piece: React.FC<Props> = ({ start, intro, name, accent, nameAt, zoom: zoomBy = 0.5, photos }) => {
  const t = useTime();
  const fan = [usePop(start + 0.1, 15), usePop(start + 0.22, 15), usePop(start + 0.36, 14)];
  const zoom = ramp(t, nameAt - 0.35, 0.6);
  const ring = usePop(nameAt + 0.1, 11);
  const [fx, fy] = photos[2].focus ?? [0.5, 0.5];
  const place = [
    { x: -150, r: -11, s: 0.84 },
    { x: 150, r: 10, s: 0.84 },
    { x: 0, r: -1.5, s: 0.94 },
  ];
  const pulse = (t * 1.3) % 1;
  return (
    <>
      <Header>
        {t < nameAt - 0.12 ? <Big at={start} size={92}>{intro}</Big> : (
          <>
            <Big at={nameAt - 0.12} size={104}>{name}</Big>
            <Big at={nameAt} size={104} color={C.yellow}>{accent}</Big>
          </>
        )}
      </Header>
      {photos.map((ph, i) => {
        const p = fan[i];
        const { x, r, s } = place[i];
        const main = i === 2;
        const sc = main ? s + 0.12 * zoom : s;
        return (
          <div key={ph.src} style={{ position: 'absolute', left: 540 - W / 2, top: 500, width: W, height: H, borderRadius: 48, overflow: 'hidden', border: `8px solid ${main ? C.yellow : '#fff'}`, boxSizing: 'border-box', boxShadow: '0 40px 90px #000c', opacity: Math.min(1, p * 2) * (main ? 1 : 1 - 0.55 * zoom), transform: `translate(${x * p * (1 + (main ? 0 : zoom * 0.8))}px, ${(1 - p) * 900}px) rotate(${r * p * (main ? 1 - zoom : 1)}deg) scale(${sc})` }}>
            <div style={{ position: 'absolute', inset: 0, transformOrigin: `${fx * 100}% ${fy * 100}%`, transform: main ? `translateY(${-180 * zoomBy * zoom}px) scale(${1.02 + zoomBy * zoom + 0.03 * (t - start)})` : `scale(${1.03 + 0.04 * (t - start)})` }}>
              <Img src={staticFile(ph.src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              {main ? (
                <svg viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
                  <circle cx={fx * W} cy={fy * H} r={86 * ring} fill="none" stroke={C.yellow} strokeWidth={11} />
                  <circle cx={fx * W} cy={fy * H} r={86 + 70 * pulse} fill="none" stroke={C.yellow} strokeWidth={6} opacity={(1 - pulse) * Math.min(1, ring)} />
                </svg>
              ) : null}
            </div>
          </div>
        );
      })}
    </>
  );
};
