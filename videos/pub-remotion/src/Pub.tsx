import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, DISPLAY, ramp, useTime } from './lib';
import { Allo } from './scenes/Allo';
import { Ancien } from './scenes/Ancien';
import { BonneAnnee, Voeux } from './scenes/Voeux';
import { Chaud } from './scenes/Chaud';
import { Cta } from './scenes/Cta';
import { Fete, Guirlande, Neige } from './scenes/Fete';
import { Flou } from './scenes/Flou';
import { Panne } from './scenes/Panne';
import { Piece } from './scenes/Piece';
import { Pieges } from './scenes/Pieges';
import { Repare } from './scenes/Repare';
import { Disco } from './scenes/Disco';
import { Quiz } from './scenes/Quiz';
import { Semaine } from './scenes/Semaine';
import { Stop } from './scenes/Stop';
import { Tache } from './scenes/Tache';
import { Tests } from './scenes/Tests';
import type { PubProps, Scene, Sub } from './types';

const TRANSITION = 0.16;
const GLOW: Record<Scene['type'], string> = { panne: C.red, stop: C.yellow, tests: C.blue, piece: '#3b5bff', repare: C.green, cta: C.blue, fete: '#ff8a3d', pieges: '#5a4dff', ancien: '#4a6cff', allo: '#ff4a5e', flou: '#3d6bff', tache: '#7b2cff', chaud: '#ff3b2e', semaine: '#2e8bff', voeux: '#ff9d42', bonneannee: '#2e8bff', quiz: '#4a3bff', disco: '#b06bff' };

const render = (s: Scene): React.ReactNode => {
  switch (s.type) {
    case 'panne': return <Panne {...s} />;
    case 'stop': return <Stop {...s} />;
    case 'tests': return <Tests {...s} />;
    case 'piece': return <Piece {...s} />;
    case 'repare': return <Repare {...s} />;
    case 'fete': return <Fete {...s} />;
    case 'pieges': return <Pieges {...s} />;
    case 'ancien': return <Ancien {...s} />;
    case 'allo': return <Allo {...s} />;
    case 'flou': return <Flou {...s} />;
    case 'tache': return <Tache {...s} />;
    case 'chaud': return <Chaud {...s} />;
    case 'semaine': return <Semaine {...s} />;
    case 'voeux': return <Voeux {...s} />;
    case 'bonneannee': return <BonneAnnee {...s} />;
    case 'quiz': return <Quiz {...s} />;
    case 'disco': return <Disco {...s} />;
    case 'cta': return <Cta {...s} />;
  }
};

const Background: React.FC<{ color: string }> = ({ color }) => {
  const t = useTime();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${50 + 12 * Math.sin(t * 0.6)}% ${50 + 6 * Math.cos(t * 0.5)}%, ${color}55, transparent 62%)` }} />
      <AbsoluteFill style={{ opacity: 0.13, backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '90px 90px', backgroundPosition: `0 ${(t * 24) % 90}px`, maskImage: 'radial-gradient(circle, #000, transparent 75%)' }} />
    </AbsoluteFill>
  );
};

const Subtitles: React.FC<{ subs: Sub[] }> = ({ subs }) => {
  const t = useTime();
  const sub = subs.find((s) => t >= s.s - 0.04 && t < s.e);
  if (!sub) return null;
  const p = ramp(t, sub.s - 0.04, 0.12);
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 1475, textAlign: 'center', transform: `scale(${0.9 + 0.1 * p})`, fontFamily: DISPLAY, fontWeight: 900, fontSize: 60, lineHeight: 1.15, WebkitTextStroke: '14px #000', paintOrder: 'stroke fill' }}>
      {sub.words.map((w, i) => {
        const active = t >= w.s - 0.02 && t < (sub.words[i + 1]?.s ?? sub.e) - 0.02;
        return <span key={i} style={{ color: active ? C.yellow : '#fff' }}>{w.w}{' '}</span>;
      })}
    </div>
  );
};

export const Pub: React.FC<PubProps> = ({ duration, audio, noel, scenes, subs }) => {
  const t = useTime();
  const idx = scenes.reduce((k, s, i) => (t >= s.start ? i : k), 0);
  const scene = scenes[idx];
  const end = scenes[idx + 1]?.start ?? duration + 1;
  const out = ramp(t, end - TRANSITION, TRANSITION);
  return (
    <AbsoluteFill>
      <Background color={GLOW[scene.type]} />
      {noel ? <Neige /> : null}
      <AbsoluteFill key={idx} style={{ opacity: 1 - out, transform: `scale(${1 + 0.12 * out + 0.006 * (t - scene.start)})`, filter: out > 0 ? `blur(${out * 14}px)` : undefined }}>
        {render(scene)}
      </AbsoluteFill>
      {noel ? <Guirlande /> : null}
      <Subtitles subs={subs} />
      {audio ? <Audio src={staticFile(audio)} /> : null}
      <div style={{ position: 'absolute', left: 0, bottom: 0, height: 10, width: `${(t / duration) * 100}%`, background: C.yellow }} />
    </AbsoluteFill>
  );
};
