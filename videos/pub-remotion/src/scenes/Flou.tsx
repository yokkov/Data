import React from 'react';
import { Img, staticFile } from 'remotion';
import { Big, C, DISPLAY, hash, Header, Phone, ramp, usePop, useTime } from '../lib';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'flou' }>;

/** Viseur d'appareil photo : photo plus ou moins nette, repères et carré de mise au point. */
const Viseur: React.FC<{ photo: string; blur: number; focus?: boolean }> = ({ photo, blur, focus = true }) => {
  const t = useTime();
  const hunt = blur > 3 ? 1 + 0.18 * Math.sin(t * 9) : 1;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#000' }}>
      <Img src={staticFile(photo)} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: `blur(${blur}px)`, transform: `scale(${1.06 + blur * 0.003})` }} />
      <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        {focus ? <g transform={`translate(540 860) scale(${hunt})`} fill="none" stroke={blur > 3 ? C.yellow : C.green} strokeWidth="10"><path d="M-190 -110 V-190 H-110 M110 -190 H190 V-110 M190 110 V190 H110 M-110 190 H-190 V110" strokeLinecap="round" /></g> : null}
      </svg>
    </div>
  );
};

const Lens: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill="#8f9abb" /><circle r={r * 0.88} fill="#0b0f22" /><circle r={r * 0.55} fill="#16224d" /><circle r={r * 0.3} fill="#2e4bb0" />
    <path d={`M${-r * 0.55} ${-r * 0.3} A${r * 0.62} ${r * 0.62} 0 0 1 ${r * 0.1} ${-r * 0.62}`} stroke="#fff" strokeWidth={r * 0.09} fill="none" strokeLinecap="round" opacity="0.8" />
  </g>
);

/** Gros plan sur le bloc caméra, au dos du téléphone. */
const Dos: React.FC<{ children?: React.ReactNode; at: number }> = ({ children, at }) => {
  const p = usePop(at, 13);
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translateY(${(1 - p) * 900}px)` }}>
      <div style={{ position: 'absolute', left: 130, top: 590, width: 820, height: 1500, borderRadius: 130, background: 'linear-gradient(140deg,#4d68c9,#2a3570)', border: '14px solid #aab4d0', boxSizing: 'border-box' }} />
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <rect x="200" y="660" width="560" height="560" rx="130" fill="#5f79d6" stroke="#ffffff33" strokeWidth="6" />
        <Lens x={345} y={805} r={118} /><Lens x={345} y={1075} r={118} /><Lens x={615} y={940} r={118} />
        {children}
      </svg>
    </div>
  );
};

const LENSES: Array<[number, number]> = [[345, 805], [345, 1075], [615, 940]];
const Essuie: React.FC<{ at: number; wipe: number; end: number }> = ({ at, wipe, end }) => {
  const t = useTime();
  const u = ramp(t, wipe, end - wipe - 0.25);
  const x = 250 + 420 * u + Math.sin(t * 20) * 60 * (u < 1 ? 1 : 0);
  const y = 830 + 200 * u + Math.cos(t * 20) * 50 * (u < 1 ? 1 : 0);
  const p = usePop(wipe - 0.15, 14);
  return (
    <Dos at={at}>
      {LENSES.map(([lx, ly], i) => {
        const clean = ramp(t, wipe + 0.15 + i * (end - wipe) * 0.24, 0.2);
        return (
          <g key={i} transform={`translate(${lx} ${ly})`}>
            <g opacity={1 - clean}><ellipse rx="92" ry="104" fill="#d9d2c0" opacity="0.62" />{[22, 42, 62, 82].map((r) => <ellipse key={r} rx={r * 0.86} ry={r} fill="none" stroke="#8d8570" strokeWidth="6" opacity="0.8" />)}</g>
            <path d="M0 -90 L14 -14 L90 0 L14 14 L0 90 L-14 14 L-90 0 L-14 -14 Z" fill="#fff" transform={`scale(${Math.sin(Math.PI * ramp(t, wipe + 0.3 + i * (end - wipe) * 0.24, 0.5))})`} />
          </g>
        );
      })}
      <g transform={`translate(${x} ${y + (1 - p) * 1000}) rotate(${Math.sin(t * 20) * 8})`}>
        <path d="M-20 -30 Q90 -70 190 -10 Q250 90 200 210 Q90 260 -10 190 Q-70 80 -20 -30 Z" fill={C.yellow} /><path d="M30 20 Q90 90 60 170 M110 0 Q150 90 130 190" stroke="#c79e00" strokeWidth="9" fill="none" strokeLinecap="round" />
      </g>
    </Dos>
  );
};

const Coque: React.FC<{ at: number; off: number; film: number }> = ({ at, off, film }) => {
  const t = useTime();
  const o = ramp(t, off, 0.45);
  const f = ramp(t, film, 0.5);
  return (
    <Dos at={at}>
      <g transform={`translate(${-f * 820} ${f * 160}) rotate(${-f * 50} 480 940)`} opacity={1 - ramp(t, film + 0.35, 0.25)}>
        <rect x="190" y="650" width="580" height="580" rx="140" fill="#dff1ff" opacity="0.5" stroke="#fff" strokeWidth="8" /><path d="M270 1120 L640 720 M400 1160 L700 830" stroke="#fff" strokeWidth="16" opacity="0.7" strokeLinecap="round" />
      </g>
      <g transform={`translate(${o * 1100} ${o * 130}) rotate(${o * 26} 540 1300)`}>
        <path fillRule="evenodd" d="M230 560 H850 Q980 560 980 690 V2120 H100 V690 Q100 560 230 560 Z M300 640 Q180 640 180 760 V1120 Q180 1240 300 1240 H660 Q780 1240 780 1120 V760 Q780 640 660 640 Z" fill="#ff7434" />
      </g>
    </Dos>
  );
};

const Carte: React.FC<{ at: number; photo: string; blur: number; text: string; left: number }> = ({ at, photo, blur, text, left }) => {
  const p = usePop(at, 11);
  const ok = blur < 3;
  return (
    <div style={{ position: 'absolute', left, top: 660, width: 440, transform: `scale(${p}) rotate(${left < 300 ? -4 : 4}deg)`, background: '#fff', borderRadius: 40, padding: 20, boxSizing: 'border-box', boxShadow: '0 30px 60px #000a' }}>
      <div style={{ position: 'relative', height: 560, borderRadius: 26, overflow: 'hidden' }}><Viseur photo={photo} blur={blur} focus={false} /></div>
      <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 56, color: C.dark, textAlign: 'center', padding: '14px 0 2px' }}>{text}</div>
      <svg width="130" height="130" viewBox="0 0 120 120" style={{ position: 'absolute', left: 155, top: -60 }}><circle cx="60" cy="60" r="56" fill={ok ? C.green : C.red} /><path d={ok ? 'M32 62 L52 82 L90 40' : 'M40 40 L80 80 M80 40 L40 80'} fill="none" stroke="#fff" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </div>
  );
};

const Confettis: React.FC<{ at: number }> = ({ at }) => {
  const u = useTime() - at;
  if (u < 0) return null;
  return <>{Array.from({ length: 60 }, (_, i) => <div key={i} style={{ position: 'absolute', left: 540 + (hash(i) - 0.5) * 1700 * Math.min(1, u * 1.8), top: 1000 - 1500 * hash(i, 2) * u + 900 * u * u, width: 18 + 16 * hash(i, 3), height: 26, borderRadius: 5, background: [C.yellow, C.blue, C.red, C.green, '#fff'][i % 5], transform: `rotate(${u * 500 * (hash(i, 4) - 0.5) + i * 40}deg)` }} />)}</>;
};

/** Photo floue → trois vérifications → vraie caméra abîmée → photo nette. */
export const Flou: React.FC<Props> = ({ photo, casse, titles, cues }) => {
  const t = useTime();
  const { camera, fete, essuie, essuieGo, coque, coqueOff, film, compare, avant, arriere, encore, vitre, abime, net } = cues;
  const title = [...titles].reverse().find((x) => t >= x.at - 0.05) ?? titles[0];
  const shrink = ramp(t, camera - 0.15, 0.4);
  const hunting = 26 + 9 * Math.sin(t * 4.2);
  const blur = t >= net ? 34 * (1 - ramp(t, net, 0.22)) : hunting;
  const zoom = ramp(t, vitre - 0.1, 0.35);
  const hit = ramp(t, abime - 0.1, 0.35);
  const card = usePop(encore - 0.1, 13);
  const party = usePop(fete, 10);
  const snap = usePop(net, 10);
  const numeros = [essuie, coque, compare];
  let view: React.ReactNode;
  if (t < fete) {
    const s = 1 - 0.55 * shrink;
    view = <><div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transformOrigin: '50% 58%', transform: `scale(${s}) rotate(${-5 * shrink}deg)`, borderRadius: 150 * shrink, overflow: 'hidden', boxShadow: `0 0 0 ${26 * shrink}px #aab4d0, 0 60px 160px #000` }}><Viseur photo={photo} blur={hunting / (0.35 + 0.65 * s)} /></div><div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 700, background: `linear-gradient(#000b,transparent)`, opacity: 1 - shrink }} /></>;
  } else if (t < essuie) {
    view = <><Confettis at={fete + 0.1} /><div style={{ position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', transform: `scale(${party}) rotate(${Math.sin(t * 5) * 4}deg)` }}><div style={{ fontSize: 400, lineHeight: 1.1 }}>📸</div></div></>;
  } else if (t < coque) view = <Essuie at={essuie - 0.1} wipe={essuieGo} end={coque} />;
  else if (t < compare) view = <Coque at={-9} off={coqueOff} film={film} />;
  else if (t < encore) view = <><Carte at={avant} photo={photo} blur={0} text="AVANT" left={80} /><Carte at={arriere} photo={photo} blur={16} text="ARRIÈRE" left={560} /></>;
  else if (t < net) view = (
    <div style={{ position: 'absolute', inset: 0, maskImage: 'linear-gradient(transparent 505px, #000 600px)' }}><div style={{ position: 'absolute', left: 240, top: 545 - 110 * hit, width: 600, transformOrigin: `${50 + 14 * hit}% ${50 + 33 * hit}%`, transform: `scale(${card * (0.86 + 0.1 * zoom + 0.55 * hit)}) rotate(${-3 + 3 * hit}deg)` }}>
      <Img src={staticFile(casse)} style={{ width: '82%', marginLeft: '9%', filter: 'drop-shadow(0 40px 60px #000)' }} />
      <svg viewBox="0 0 500 923" style={{ position: 'absolute', left: '9%', top: 0, width: '82%', overflow: 'visible' }}><ellipse cx="310" cy="770" rx="190" ry="130" fill="none" stroke={C.red} strokeWidth="13" strokeLinecap="round" strokeDasharray="1020" strokeDashoffset={1020 * (1 - ramp(t, abime, 0.4))} transform="rotate(-6 310 770)" /></svg>
    </div></div>
  );
  else view = <div style={{ position: 'absolute', left: 285, top: 560, transform: `scale(${0.9 + 0.1 * snap}) rotate(${2 - 2 * snap}deg)` }}><Phone width={430} glow={C.green}><Viseur photo={photo} blur={blur} /></Phone></div>;
  return (
    <>
      {view}
      {numeros.map((at, i) => (t >= at && t < (numeros[i + 1] ?? encore) ? <Numero key={at} at={at} n={i + 1} /> : null))}
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: t >= net ? 0.95 * (1 - ramp(t, net, 0.3)) : t >= fete ? 0.8 * (1 - ramp(t, fete, 0.25)) : 0 }} />
      <Header>
        <Big key={`a${title.at}`} at={title.at - 0.1} size={112}>{title.top}</Big>
        <Big key={`b${title.at}`} at={title.at + 0.08} size={132} color={t >= net ? C.green : C.yellow}>{title.accent}</Big>
      </Header>
    </>
  );
};

const Numero: React.FC<{ at: number; n: number }> = ({ at, n }) => {
  const p = usePop(at, 9);
  return <div style={{ position: 'absolute', left: 60, top: 500, width: 150, height: 150, borderRadius: 75, background: C.yellow, color: C.dark, fontFamily: DISPLAY, fontWeight: 900, fontSize: 104, lineHeight: '146px', textAlign: 'center', transform: `scale(${p}) rotate(-8deg)`, boxShadow: '0 20px 40px #0009' }}>{n}</div>;
};
