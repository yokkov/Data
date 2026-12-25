import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, Img, OffthreadVideo, Sequence, staticFile, useVideoConfig } from 'remotion';
import { DISPLAY, hash, ramp, usePop, useTime } from './lib';

/** Présentation « collage » : tête découpée, papier, bleu électrique, textes en arc. Médias dans public/<dossier>/. */
export type PresentationProps = { duration: number; dossier: string; nom: string; ville: string; compte: string; bio: string[] };

const BLUE = '#2447F5';
const INK = '#0c0d12';
const PAPER = '#ecebe6';
const ANTON = 'Anton, sans-serif';
const MARKER = "'Permanent Marker', cursive";
const CUT = { a: 2.42, b: 7.3, c: 11.3, d: 14.2, e: 18.85, f: 24.45 };
const Dir = React.createContext('');
const useSrc = () => { const d = React.useContext(Dir); return (f: string) => staticFile(`${d}/${f}`); };

const Paper: React.FC<{ color?: string }> = ({ color = PAPER }) => (
  <AbsoluteFill style={{ background: color }}>
    <svg width="1080" height="1920" style={{ position: 'absolute', opacity: 0.16 }}><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="4" seed="4" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.9 0 0 0 -0.25" /></filter><rect width="1080" height="1920" filter="url(#grain)" /></svg>
  </AbsoluteFill>
);

const Pop: React.FC<{ at: number; style?: React.CSSProperties; rot?: number; damping?: number; children: React.ReactNode }> = ({ at, style, rot = 0, damping = 11, children }) => {
  const p = usePop(at, damping);
  return <div style={{ position: 'absolute', ...style, opacity: Math.min(1, p * 3), transform: `rotate(${rot * (2 - p)}deg) scale(${p})` }}>{children}</div>;
};

type Mot = { at: number; w: string; accent?: boolean };
/** Mots posés un par un sur une courbe. */
const Arc: React.FC<{ d: string; mots: Mot[]; size: number; color?: string; id: string }> = ({ d, mots, size, color = INK, id }) => {
  const t = useTime();
  return (
    <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
      <path id={id} d={d} fill="none" />
      <text fontSize={size} fontFamily={DISPLAY} fontWeight={800} fill={color} textAnchor="middle">
        <textPath href={`#${id}`} startOffset="50%">
          {mots.map((m) => <tspan key={m.w + m.at} opacity={ramp(t, m.at - 0.06, 0.12)} fill={m.accent ? BLUE : color} fontFamily={m.accent ? ANTON : DISPLAY} fontWeight={m.accent ? 400 : 800} fontSize={m.accent ? size * 1.45 : size}>{m.w}&#160;</tspan>)}
        </textPath>
      </text>
    </svg>
  );
};

const Ruban: React.FC<{ text: string; w: number }> = ({ text, w }) => (
  <div style={{ width: w, height: 220, background: '#f3efdf', clipPath: 'polygon(0 6%,2% 18%,0 32%,2% 46%,0 60%,2% 76%,0 94%,100% 100%,98% 84%,100% 68%,98% 52%,100% 36%,98% 20%,100% 0)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: ANTON, fontSize: 150, color: BLUE, letterSpacing: 2 }}>{text}</div>
);

/** Tête autocollante avec ruban sous le menton. `split` écarte le haut et le bas. */
const Tete: React.FC<{ w: number; photo: 1 | 2 | 3; ruban: string; split?: number }> = ({ w, photo, ruban, split = 0 }) => {
  const src = useSrc();
  const k = w / 980;
  const half = (clip: string, dy: number, r: number) => (
    <div style={{ position: 'absolute', inset: 0, filter: 'drop-shadow(0 16px 18px #0006)', transform: `translate(${r * 9}px, ${dy}px) rotate(${r}deg)` }}><Img src={src(`tete${photo}.png`)} style={{ width: 980, height: 1474, clipPath: clip }} /></div>
  );
  return (
    <div style={{ width: w, height: 1474 * k, position: 'relative' }}>
      <div style={{ width: 980, height: 1474, position: 'absolute', left: 0, top: 0, transform: `scale(${k})`, transformOrigin: '0 0' }}>
        {split > 0 ? <>{half('polygon(0 0,100% 0,100% 51%,0 51.5%)', -30 * split, -2 * split)}{half('polygon(0 51.5%,100% 51%,100% 100%,0 100%)', 70 * split, 2 * split)}</> : half('none', 0, 0)}
        <div style={{ position: 'absolute', left: 700, top: 930 + 70 * split, width: 250, height: 250, borderRadius: 125, background: BLUE, border: '14px solid #fff', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 130, transform: 'rotate(-14deg)', filter: 'drop-shadow(0 8px 10px #0005)' }}>🔧</div>
        <div style={{ position: 'absolute', left: 120, top: 1185 + 70 * split, transform: 'rotate(-5deg)', filter: 'drop-shadow(0 10px 10px #0006)' }}><Ruban text={ruban} w={700} /></div>
      </div>
    </div>
  );
};

const Trait: React.FC<{ d: string; at: number; dur?: number; w?: number; color?: string }> = ({ d, at, dur = 0.35, w = 11, color = BLUE }) => (
  <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(useTime(), at, dur)} opacity={useTime() >= at ? 1 : 0} />
);

/** 1. « À partir de maintenant, je me montre ! » */
const Intro: React.FC = () => {
  const t = useTime();
  const src = useSrc();
  const big = usePop(1.28, 12);
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      <OffthreadVideo muted src={src('moi.mp4')} style={{ position: 'absolute', width: 1080, height: 1920, transform: `scale(${1.02 + 0.05 * big + t * 0.01})` }} />
      <AbsoluteFill style={{ background: 'linear-gradient(#0000 50%, #000b 88%)' }} />
      <div style={{ position: 'absolute', left: 85, top: 1090, fontFamily: DISPLAY, fontWeight: 800, fontSize: 66, color: '#fff', opacity: 1 }}>À partir de</div>
      <Pop at={0.55} style={{ left: 80, top: 1140, transformOrigin: '0 50%' }}><div style={{ fontFamily: ANTON, fontSize: 194, lineHeight: 1.15, color: '#fff', textShadow: '0 12px 40px #000a' }}>MAINTENANT</div></Pop>
      <Pop at={1.36} rot={-5} style={{ left: 130, top: 1400 }}><div style={{ fontFamily: ANTON, fontSize: 130, color: '#fff', background: BLUE, padding: '4px 40px 12px', whiteSpace: 'nowrap' }}>JE ME MONTRE !</div></Pop>
    </AbsoluteFill>
  );
};

/** 2. Collage : prénom, métier, ville. */
const Collage: React.FC<{ nom: string; ville: string }> = ({ nom, ville }) => {
  const t = useTime();
  const src = useSrc();
  const p = usePop(CUT.a, 12);
  const split = ramp(t, 5.42, 0.25);
  const phone = usePop(5.7, 11);
  return (
    <AbsoluteFill>
      <Paper />
      <div style={{ position: 'absolute', left: 255, top: 440, transform: `rotate(${3 * Math.sin(t * 2)}deg) scale(${0.5 + 0.5 * p + 0.025 * (t - CUT.a)})` }}><Tete photo={3} w={570} ruban={t >= 4.8 ? '+10 ANS' : 'SALUT !'} split={split} /></div>
      <Arc id="a1" d="M60 330 Q250 170 520 170" size={62} mots={[{ at: 2.58, w: 'Moi,' }, { at: 2.92, w: "c'est" }]} />
      <Pop at={3.02} rot={-6} style={{ left: 90, right: 90, top: 205, textAlign: 'center' }}><div style={{ fontFamily: MARKER, fontSize: Math.min(225, 1420 / nom.length), color: BLUE, lineHeight: 1.1 }}>{nom}</div></Pop>
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
        <Trait at={3.4} d="M235 430 Q540 385 850 418 M300 456 Q560 425 790 444" />
        <g transform="translate(59 -14) scale(0.89)">
        <Trait at={4.0} d="M575 878 q105 -70 170 25 q30 105 -85 115 q-130 -5 -115 -100 q10 -60 90 -62" />
        <Trait at={4.3} d="M120 700 l60 40 M100 800 l70 6 M135 905 l58 -30" />
        <Trait at={4.45} d="M905 650 l50 50 m0 -50 l-50 50 M905 750 l50 50 m0 -50 l-50 50" />
        </g>
        <Trait at={6.75} d="M285 1688 Q540 1733 800 1680" w={14} />
      </svg>
      <Pop at={3.7} rot={-8} style={{ left: 30, top: 930 }}><div style={{ background: INK, color: '#fff', fontFamily: ANTON, fontSize: 80, padding: '4px 26px 10px' }}>TECHNICIEN</div></Pop>
      <div style={{ position: 'absolute', left: 740, top: 850, transform: `translate(${(1 - phone) * 600}px, ${(1 - phone) * 300}px) rotate(${18 + 5 * Math.sin(t * 3)}deg)`, filter: 'drop-shadow(0 18px 18px #0006)' }}><Img src={src('casse.png')} style={{ width: 270 }} /></div>
      <Pop at={5.55} rot={3} style={{ left: 0, right: 0, top: 1405, textAlign: 'center' }}><div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 60, color: INK }}>je répare les téléphones à</div></Pop>
      <Pop at={6.6} rot={-3} style={{ left: 0, right: 0, top: 1468, textAlign: 'center' }}><div style={{ fontFamily: ANTON, fontSize: 178, lineHeight: 1.2, color: BLUE }}>{ville}</div></Pop>
    </AbsoluteFill>
  );
};

const PANNES = [{ at: 7.45, w: 'ÉCRANS' }, { at: 8.12, w: 'BATTERIES' }, { at: 8.78, w: 'CONNECTEURS' }, { at: 9.5, w: 'CAMÉRAS' }];
/** 3. Mur de vrais plans d'atelier, puis mot géant découpé dans la vidéo. */
const Mur: React.FC = () => {
  const t = useTime();
  const { fps } = useVideoConfig();
  const src = useSrc();
  const idx = PANNES.reduce((k, p, i) => (t >= p.at - 0.03 ? i : k), 0);
  const p = usePop(PANNES[idx].at - 0.03, 13);
  const all = t >= 10.4;
  const stretch = usePop(10.4, 13);
  return (
    <AbsoluteFill style={{ background: '#05060a' }}>
      <Sequence from={Math.round(CUT.b * fps)} layout="none"><OffthreadVideo muted src={src('mur.mp4')} style={{ position: 'absolute', width: 1080, height: 1920, transform: `scale(${1.16 - 0.03 * (t - CUT.b)}) translateY(${-14 * (t - CUT.b)}px)` }} /></Sequence>
      {!all ? (
        <>
          <AbsoluteFill style={{ background: '#05060a8c' }} />
          {Array.from({ length: 12 }, (_, i) => <div key={i} style={{ position: 'absolute', left: (i % 3) * 360, top: Math.floor(i / 3) * 480, width: 360, height: 480, background: '#05060a', opacity: hash(i, Math.floor(t * 4)) > 0.68 ? 0.95 : 0 }} />)}
          <div style={{ position: 'absolute', left: 220, top: 480, transform: `rotate(${(idx % 2 ? 1 : -1) * (3 + 10 * (1 - p))}deg) scale(${0.7 + 0.3 * p})`, boxShadow: '0 40px 90px #000c' }}><Img src={src(`p${idx + 1}.jpg`)} style={{ width: 640, height: 800, border: '16px solid #fff', boxSizing: 'border-box', display: 'block' }} /></div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 1190, textAlign: 'center', transform: `rotate(-3deg) scale(${0.6 + 0.4 * p})` }}><span style={{ fontFamily: ANTON, fontSize: 164, color: '#fff', background: BLUE, padding: '0 36px 10px' }}>{PANNES[idx].w}</span></div>
        </>
      ) : (
        <AbsoluteFill style={{ background: '#fff', mixBlendMode: 'screen' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 215, textAlign: 'center', fontFamily: ANTON, fontSize: 190, color: '#000' }}>TOUTES LES</div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 480, height: 1200, display: 'flex', justifyContent: 'center' }}><div style={{ fontFamily: ANTON, fontSize: 352, lineHeight: '400px', height: 400, color: '#000', transformOrigin: '50% 0', transform: `scale(${1.02}, ${0.3 + 2.5 * stretch})`, whiteSpace: 'nowrap' }}>PANNES</div></div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

const LIGNES = ['TOUT LE MONDE TE DIT', 'JETTE-LE', 'ACHÈTE-EN UN NEUF'];
/** 4. Champ de mots vu du dessus. */
const Foule: React.FC = () => {
  const t = useTime();
  const u = t - CUT.c;
  const zoom = 1.55 - 0.85 * ramp(t, CUT.c, 2.7);
  const said = [11.4, 12.4, 13.1];
  return (
    <AbsoluteFill>
      <Paper color="#dcdcda" />
      <div style={{ position: 'absolute', left: 540, top: 960, transform: `rotate(${-24 + 5 * u}deg) scale(${zoom})` }}>
        {Array.from({ length: 17 }, (_, r) => {
          const k = r % 3;
          const line = `${LIGNES[k]}  `.repeat(k === 1 ? 9 : 4);
          return <div key={r} style={{ position: 'absolute', left: -1900 + (r % 2 ? 1 : -1) * 90 * u - hash(r) * 200, top: (r - 8.5) * 205, fontFamily: ANTON, fontSize: 190, lineHeight: '205px', color: k === 1 ? INK : BLUE, whiteSpace: 'pre', opacity: ramp(t, said[k] - 0.05, 0.12) }}>{line}</div>;
        })}
      </div>
      <div style={{ position: 'absolute', left: 345, top: 640, transform: `rotate(${-6 + 6 * Math.sin(t * 3)}deg) scale(${1.25 - 0.25 * ramp(t, CUT.c, 2.7)})`, transformOrigin: '50% 50%' }}><Tete photo={1} w={390} ruban="PFFF…" /></div>
    </AbsoluteFill>
  );
};

const Feuille: React.FC<{ i: number }> = ({ i }) => {
  const u = useTime() - CUT.d;
  const y = -300 + ((hash(i) * 2300 + u * (260 + 240 * hash(i, 2))) % 2400);
  return <div style={{ position: 'absolute', left: hash(i, 3) * 1080 - 60 + 60 * Math.sin(u * 2 + i), top: y, width: 90 + 70 * hash(i, 4), height: 120 + 80 * hash(i, 4), background: '#e8e6de', opacity: 0.25 + 0.5 * hash(i, 5), transform: `perspective(600px) rotateX(${u * 120 + i * 50}deg) rotateY(${u * 90 + i * 70}deg) rotate(${i * 40}deg)` }} />;
};

const Panneau: React.FC<{ at: number; out?: number; children: React.ReactNode }> = ({ at, out = 99, children }) => {
  const t = useTime();
  const p = usePop(at, 11);
  const o = ramp(t, out, 0.2);
  return <div style={{ position: 'absolute', left: 90, top: 330, width: 900, height: 620, background: '#efede5', boxShadow: '0 50px 100px #000b', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: Math.min(1, p * 4) * (1 - o), transform: `perspective(1400px) translateY(${(1 - p) * -700 - o * 900}px) rotateY(${-10 + 6 * Math.sin(t * 1.8)}deg) rotate(${-4 + 14 * (1 - p)}deg)` }}>{children}</div>;
};

/** 5. Le contre-pied : « répare-le », puis le chrono. */
const Repare: React.FC = () => {
  const t = useTime();
  const repare = usePop(15.32, 9);
  const devant = usePop(17.95, 10);
  const min = Math.round(30 * ramp(t, 16.9, 0.75));
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 42%,#31456b,#0b101d 70%)' }}>
      {Array.from({ length: 26 }, (_, i) => <Feuille key={i} i={i} />)}
      <div style={{ position: 'absolute', left: 290, top: 1010, transform: `rotate(${4 * Math.sin(t * 2.5)}deg)` }}><Tete photo={2} w={500} ruban={t >= 17.1 ? 'CHRONO !' : 'ÉCOUTE…'} /></div>
      <Panneau at={14.35} out={16.12}>
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 64, color: INK, opacity: ramp(t, 14.6, 0.12) }}>Moi, je te dis :</div>
        <div style={{ fontFamily: ANTON, fontSize: 190, whiteSpace: 'nowrap', lineHeight: 1.25, color: BLUE, transform: `scale(${repare})` }}>RÉPARE-LE !</div>
      </Panneau>
      {t >= 16.15 ? <Panneau at={16.2}>
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 64, color: INK }}>Ton écran ?</div>
        <div style={{ fontFamily: ANTON, fontSize: 270, lineHeight: 1.2, color: BLUE, fontVariantNumeric: 'tabular-nums' }}>{min} MIN</div>
        <div style={{ fontFamily: ANTON, fontSize: 92, lineHeight: 1.2, color: '#fff', background: INK, padding: '0 30px 8px', transform: `scale(${devant})` }}>DEVANT TOI</div>
      </Panneau> : null}
    </AbsoluteFill>
  );
};

/** 6. Carte de profil, curseur et message. */
const Profil: React.FC<Pick<PresentationProps, 'nom' | 'compte' | 'bio'>> = ({ nom, compte, bio }) => {
  const t = useTime();
  const p = usePop(CUT.e, 13);
  const suivi = t >= 19.62;
  const msg = t >= 20.98;
  const move = ramp(t, 20.2, 0.6);
  const press = (at: number) => (t >= at - 0.1 && t < at + 0.12 ? 0.92 : 1);
  const btn = (bg: string, color: string, s: number): React.CSSProperties => ({ flex: 1, height: 116, borderRadius: 26, background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: DISPLAY, fontWeight: 800, fontSize: 48, transform: `scale(${s})` });
  const cx = 330 + 400 * move;
  const cy = 1010 + 700 * (1 - ramp(t, 19.0, 0.5));
  return (
    <AbsoluteFill>
      <Paper color="#e9e9ee" />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 205, textAlign: 'center', fontFamily: ANTON, fontSize: msg ? 150 : 190, lineHeight: 1.2, color: BLUE }}>
        {t >= 19.15 && !(t >= 20.2) ? <Pop at={19.15} style={{ left: 0, right: 0 }}>ABONNE-TOI</Pop> : null}
        {t >= 20.2 ? <Pop at={20.2} style={{ left: 0, right: 0 }}><span style={{ fontSize: 102, whiteSpace: 'nowrap' }}>ENVOIE-MOI UN MESSAGE</span></Pop> : null}
      </div>
      <div style={{ position: 'absolute', left: 120, top: 510, width: 840, height: 1010, borderRadius: 60, background: '#fff', boxShadow: '0 60px 120px #1a245055', padding: 56, boxSizing: 'border-box', transform: `perspective(1800px) translateY(${(1 - p) * 1400}px) rotateY(${-9 + 5 * Math.sin((t - CUT.e) * 1.1)}deg) rotateX(5deg) rotate(1.5deg)`, fontFamily: DISPLAY, color: INK }}>
        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 48 }}>{compte}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 44, marginTop: 36 }}>
          <div style={{ width: 250, height: 250, borderRadius: 125, background: BLUE, overflow: 'hidden', position: 'relative', flexShrink: 0 }}><div style={{ position: 'absolute', left: 35, top: -20 }}><Tete photo={3} w={180} ruban="PRO" /></div></div>
          <div><div style={{ fontWeight: 900, fontSize: 62 }}>{nom}</div>{bio.map((b) => <div key={b} style={{ fontWeight: 600, fontSize: 38, lineHeight: 1.45, whiteSpace: 'nowrap' }}>{b}</div>)}</div>
        </div>
        <div style={{ display: 'flex', gap: 26, marginTop: 66 }}>
          <div style={btn(suivi ? '#e4e6ee' : BLUE, suivi ? INK : '#fff', press(19.62))}>{suivi ? 'Abonné ✓' : 'Suivre'}</div>
          <div style={btn(msg ? BLUE : '#e4e6ee', msg ? '#fff' : INK, press(20.98))}>Message</div>
        </div>
        {[{ at: 21.62, w: 'Mon modèle 📱' }, { at: 22.5, w: 'Mon problème 🔧' }].map((b, i) => <Pop key={b.w} at={b.at} style={{ right: 56, top: 690 + i * 130, transformOrigin: '100% 100%' }}><div style={{ background: BLUE, color: '#fff', fontWeight: 800, fontSize: 52, padding: '20px 40px', borderRadius: '44px 44px 10px 44px', whiteSpace: 'nowrap' }}>{b.w}</div></Pop>)}
      </div>
      <Pop at={23.45} rot={-7} style={{ left: 190, top: 1500 }}><div style={{ fontFamily: MARKER, fontSize: 118, color: '#fff', background: BLUE, padding: '0 50px 6px', whiteSpace: 'nowrap', boxShadow: '0 20px 50px #0005' }}>Allez, go !</div></Pop>
      {t < 21.8 ? <div style={{ position: 'absolute', left: cx, top: cy, width: 74, height: 74, borderRadius: 37, background: '#1118', border: '5px solid #fff', transform: `scale(${press(19.62) * press(20.98)})` }} /> : null}
    </AbsoluteFill>
  );
};

/** 7. Dernier plan réel, plein cadre. */
const Fin: React.FC = () => {
  const { fps } = useVideoConfig();
  const src = useSrc();
  return (
    <AbsoluteFill>
      <Sequence from={Math.round(CUT.f * fps)} layout="none"><OffthreadVideo muted src={src('fin.mp4')} style={{ width: 1080, height: 1920 }} /></Sequence>
      <Pop at={CUT.f + 0.1} rot={-5} style={{ left: 130, top: 1330 }}><div style={{ fontFamily: ANTON, fontSize: 150, color: '#fff', background: BLUE, padding: '4px 44px 14px', whiteSpace: 'nowrap' }}>ÉCRIS-MOI !</div></Pop>
    </AbsoluteFill>
  );
};

const useFonts = (dossier: string) => {
  const [handle] = useState(() => delayRender('polices'));
  useEffect(() => {
    const faces = [new FontFace('Anton', `url(${staticFile(`${dossier}/anton.woff2`)})`), new FontFace('Permanent Marker', `url(${staticFile(`${dossier}/permanent-marker.woff2`)})`)];
    Promise.all(faces.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); continueRender(handle); });
  }, [dossier, handle]);
};

export const Presentation: React.FC<PresentationProps> = ({ dossier, nom, ville, compte, bio }) => {
  const t = useTime();
  useFonts(dossier);
  const cuts = Object.values(CUT);
  const flash = Math.max(0, ...cuts.map((c) => (t >= c ? 1 - (t - c) / 0.16 : 0)));
  const scene = t < CUT.a ? <Intro /> : t < CUT.b ? <Collage nom={nom} ville={ville} /> : t < CUT.c ? <Mur /> : t < CUT.d ? <Foule /> : t < CUT.e ? <Repare /> : t < CUT.f ? <Profil nom={nom} compte={compte} bio={bio} /> : <Fin />;
  return (
    <Dir.Provider value={dossier}>
      <AbsoluteFill style={{ background: '#000' }}>
        <AbsoluteFill style={{ transform: `scale(${1 + 0.1 * flash * flash})` }}>{scene}</AbsoluteFill>
        <AbsoluteFill style={{ background: '#fff', opacity: 0.55 * flash }} />
        <Audio src={staticFile(`${dossier}/son.wav`)} />
      </AbsoluteFill>
    </Dir.Provider>
  );
};
