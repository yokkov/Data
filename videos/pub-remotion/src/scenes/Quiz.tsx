import React from 'react';
import { Big, C, DISPLAY, hash, Header, ramp, usePop, useTime } from '../lib';
import { Eclats, Mood, Perso } from '../Perso';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'quiz' }>;

/** Plateau de jeu : projecteurs qui balaient et sol brillant. */
const Plateau: React.FC<{ color: string }> = ({ color }) => {
  const t = useTime();
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 48%, ${color}88, transparent 66%)` }} />
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen' }}>
        <defs><linearGradient id="spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.24" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
        {[60, 380, 700, 1020].map((x, i) => <path key={x} d="M-16 0 L16 0 L230 1560 L-230 1560 Z" fill="url(#spot)" transform={`translate(${x} -60) rotate(${(540 - x) / 30 + 15 * Math.sin(t * 1.7 + i * 1.6)})`} />)}
      </svg>
    </>
  );
};

/** Carte réponse : bleue, puis verte (bonne) ou éteinte (mauvaise). */
const Carte: React.FC<{ at: number; lettre: string; texte: string; top: number; etat: 'attente' | 'bonne' | 'mauvaise'; actif: boolean }> = ({ at, lettre, texte, top, etat, actif }) => {
  const t = useTime();
  const p = usePop(at, 12);
  const color = etat === 'bonne' ? C.green : etat === 'mauvaise' ? '#3a4160' : C.blue;
  const pulse = etat === 'bonne' ? 1.04 + 0.02 * Math.sin(t * 14) : actif ? 1.03 : 1;
  return (
    <div style={{ position: 'absolute', left: 90, top, width: 860, height: 128, borderRadius: 64, border: `7px solid ${actif ? C.yellow : '#ffffffcc'}`, boxSizing: 'border-box', background: `linear-gradient(180deg, ${color}, #101a3a)`, display: 'flex', alignItems: 'center', gap: 28, paddingLeft: 12, color: '#fff', fontFamily: DISPLAY, fontWeight: 900, fontSize: 52, letterSpacing: -1, whiteSpace: 'nowrap', opacity: (etat === 'mauvaise' ? 0.5 : 1) * Math.min(1, p * 2), transform: `translateX(${(1 - p) * -700}px) scale(${pulse})`, boxShadow: '0 18px 40px #0008' }}>
      <span style={{ width: 92, height: 92, borderRadius: 46, background: C.yellow, color: C.dark, fontSize: 66, lineHeight: '90px', textAlign: 'center', letterSpacing: 0 }}>{lettre}</span>{texte}
    </div>
  );
};

/** Bande de ruban adhésif translucide qui se déroule. */
const Scotch: React.FC<{ at: number; x: number; y: number; w: number; angle: number; h?: number }> = ({ at, x, y, w, angle, h = 84 }) => {
  const u = ramp(useTime(), at, 0.3);
  const dents = Array.from({ length: 7 }, (_, i) => `${i % 2 ? 100 : 97}% ${(i * 100) / 6}%`).join(',');
  const gauche = Array.from({ length: 7 }, (_, i) => `${i % 2 ? 0 : 3}% ${100 - (i * 100) / 6}%`).join(',');
  return <div style={{ position: 'absolute', left: x, top: y, width: w * u, height: h, background: 'linear-gradient(180deg,#fff6cfcc,#f3dd94b8 30%,#ffeeb0c0)', clipPath: `polygon(${dents},${gauche})`, transformOrigin: '0 50%', transform: `rotate(${angle}deg)` }} />;
};

const Duree: React.FC<{ troisAt: number; deuxAt: number; unAt: number }> = ({ troisAt, deuxAt, unAt }) => {
  const t = useTime();
  const at = t >= unAt ? unAt : t >= deuxAt ? deuxAt : troisAt;
  const p = usePop(at, 9);
  return (
    <div style={{ position: 'absolute', left: 365, top: 575, width: 350, height: 350, borderRadius: 175, background: C.dark, border: `22px solid ${C.yellow}`, boxSizing: 'border-box', color: '#fff', fontFamily: DISPLAY, fontWeight: 900, fontSize: 230, lineHeight: '296px', textAlign: 'center', transform: `scale(${p})`, boxShadow: `0 0 90px ${C.yellow}88` }}>{t >= unAt ? 1 : t >= deuxAt ? 2 : 3}</div>
  );
};

/** Quiz A / B / C : l'écran vient de casser, que fais-tu ? */
export const Quiz: React.FC<Props> = ({ titles, reponses, bonne, cues }) => {
  const t = useTime();
  const { casse, trois, deux, un, verdict, scotch, verre, attention, rien } = cues;
  const title = [...titles].reverse().find((x) => t >= x.at - 0.05) ?? titles[0];
  const actif = t < trois ? reponses.reduce((n, r, i) => (t >= r.at ? i : n), -1) : -1;
  const questions = actif >= 0 || t >= trois;
  const intro = usePop(-0.35, 13);
  const g = ramp(t, reponses[0].at - 0.1, 0.35); // le téléphone rétrécit pour laisser place aux cartes
  const grand = t >= scotch;
  const pop = usePop(t >= attention ? attention : grand ? scotch : -9, 12);
  const mood: Mood = t < casse ? 'content' : t >= attention ? 'triste' : t >= verdict ? 'content' : actif === 0 ? 'content' : t >= trois ? 'peur' : 'triste';
  const shake = t >= casse && t < casse + 0.35 ? Math.sin(t * 70) * 14 : actif === 2 ? Math.sin(t * 40) * 5 : 0;
  const tombe = t < casse ? -60 * Math.sin(Math.PI * ramp(t, casse - 0.45, 0.45)) : 0;
  const vert = t >= verdict && t < attention;
  const colle = ramp(t, rien, 0.5);
  const act = usePop(actif >= 0 ? reponses[actif].at + 0.45 : -9, 9);
  return (
    <>
      <Plateau color={t >= attention ? C.red : vert ? C.green : '#4a3bff'} />
      {!grand && !(t >= trois && t < verdict) ? (
        <div style={{ position: 'absolute', left: 540 - 205 + shake, top: 590 + tombe - 55 * g, transformOrigin: '50% 0', transform: `scale(${(0.8 + 0.2 * intro) * (1 - 0.47 * g)})` }}>
          <Perso width={410} mood={mood} crackAt={casse} glow="#8a7bff" />
          {actif === 1 || t >= verdict ? <><Scotch at={reponses[1].at + 0.5} x={-30} y={250} w={470} angle={-18} /><Scotch at={reponses[1].at + 0.75} x={-25} y={560} w={470} angle={14} /></> : null}
          {actif === 0 ? <div style={{ position: 'absolute', left: 340, top: 60, fontSize: 250, lineHeight: 1, transform: `scale(${act})` }}>😎</div> : null}
          {actif === 2 ? <div style={{ position: 'absolute', left: 430 + 24 * Math.sin(t * 9), top: 210, fontSize: 300, lineHeight: 1, transform: `scale(${-act}, ${act})` }}>🌬️</div> : null}
        </div>
      ) : null}
      {t < reponses[0].at ? <Eclats x={540} y={980} at={casse} /> : null}
      {t >= trois && t < verdict ? <Duree troisAt={trois} deuxAt={deux} unAt={un} /> : null}
      {questions && !grand ? reponses.map((r, i) => <Carte key={r.lettre} {...r} top={975 + 148 * i} actif={i === actif} etat={t < verdict ? 'attente' : i === bonne ? 'bonne' : 'mauvaise'} />) : null}
      {grand ? (
        <div style={{ position: 'absolute', left: 335, top: 590, transform: `scale(${0.88 + 0.12 * pop}) rotate(${Math.sin(t * 2) * 2}deg)` }}>
          <Perso width={410} mood={mood} crackAt={0} glow={t >= attention ? C.red : C.green} />
          <Scotch at={scotch + 0.1} x={-40} y={130} w={490} angle={-14} /><Scotch at={scotch + 0.3} x={-40} y={330} w={490} angle={11} /><Scotch at={scotch + 0.5} x={-40} y={600} w={490} angle={-9} />
          {t < attention ? Array.from({ length: 12 }, (_, i) => { const u = ramp(t, verre + i * 0.035, 0.35); const a = hash(i) * 6.28; const d = 330 * (1 - u); return <div key={i} style={{ position: 'absolute', left: 50 + 290 * hash(i, 2) + Math.cos(a) * d, top: 130 + 520 * hash(i, 3) + Math.sin(a) * d, width: 34, height: 30, background: '#e8f6ff', clipPath: 'polygon(0 0,100% 30%,55% 100%)', opacity: u, transform: `rotate(${i * 47 + 300 * (1 - u)}deg)` }} />; }) : null}
        </div>
      ) : null}
      {t >= rien ? <div style={{ position: 'absolute', left: 120, top: 905, width: 840, padding: '20px 0 30px', borderRadius: 34, border: `14px solid ${C.red}`, boxSizing: 'border-box', background: '#fffffff2', color: C.red, fontFamily: DISPLAY, fontWeight: 900, fontSize: 118, lineHeight: 1, letterSpacing: -4, textAlign: 'center', opacity: Math.min(1, colle * 3), transform: `scale(${2.4 - 1.4 * colle}) rotate(-9deg)`, boxShadow: '0 30px 70px #000a' }}>PAS RÉPARÉ !</div> : null}
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: t >= verdict ? 0.6 * (1 - ramp(t, verdict, 0.25)) : t >= casse ? 0.5 * (1 - ramp(t, casse, 0.18)) : 0 }} />
      <Header>
        <Big key={`a${title.at}`} at={title.at - 0.1} size={112}>{title.top}</Big>
        <Big key={`b${title.at}`} at={title.at + 0.08} size={132} color={t >= attention ? '#ff5a62' : vert ? C.green : C.yellow}>{title.accent}</Big>
      </Header>
    </>
  );
};
