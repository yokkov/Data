import React from 'react';
import { Big, C, DISPLAY, Header, Plug, hash, ramp, usePop, useTime } from '../lib';
import { Eclats, Perso } from '../Perso';
import type { Scene } from '../types';
import { Step } from './Tests';

type Props = Extract<Scene, { type: 'pieges' }>;
type Item = Props['items'][number];

const Verre: React.FC<{ item: Item }> = ({ item }) => {
  const t = useTime();
  const [offAt, plugAt] = item.cues;
  const tilt = ramp(t, item.at + 0.15, 0.4);
  const pour = ramp(t, item.at + 0.45, 0.25) * (1 - ramp(t, offAt - 0.1, 0.3));
  const wet = ramp(t, item.at + 0.65, 0.2);
  const away = ramp(t, offAt, 0.3);
  const plug = usePop(plugAt - 0.15, 14);
  const ban = usePop(plugAt + 0.35, 10);
  return (
    <>
      <div style={{ position: 'absolute', left: 360, top: 600, transform: `rotate(${-4 + 2 * Math.sin(t * 9) * wet * (1 - away)}deg)` }}>
        <Perso width={360} mood={t >= offAt + 0.1 ? 'eteint' : wet > 0.4 ? 'peur' : 'content'} />
        {Array.from({ length: 16 }, (_, i) => <div key={i} style={{ position: 'absolute', left: 24 + hash(i) * 290, top: 40 + hash(i, 2) * 500 + ((t * (30 + i * 4)) % 90), width: 16 + (i % 3) * 9, height: 24 + (i % 4) * 9, borderRadius: '50% 50% 50% 50% / 65% 65% 40% 40%', background: 'linear-gradient(160deg,#fff,#ffcf5a 45%,#e79a1e)', opacity: wet * 0.92 }} />)}
      </div>
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
        <path d={`M722 640 Q600 610 566 ${640 + 120 * pour}`} fill="none" stroke="#ffc947" strokeWidth={46 * pour} strokeLinecap="round" />
      </svg>
      <div style={{ position: 'absolute', left: 720, top: 520, transform: `translate(${away * 500}px, ${-away * 200}px) rotate(${-105 * tilt}deg)`, transformOrigin: '40px 60px' }}>
        <svg width="190" height="380" viewBox="0 0 190 380" style={{ overflow: 'visible' }}>
          <path d="M20 0 L50 210 Q95 240 140 210 L170 0 Z" fill="#dff1ff33" stroke="#e8f5ff" strokeWidth="8" strokeLinejoin="round" />
          <path d="M33 85 L51 204 Q95 230 139 204 L157 85 Z" fill="#ffc947" opacity={1 - ramp(t, item.at + 0.5, 0.8)} />
          <path d="M95 232 V350 M40 360 Q95 335 150 360" stroke="#e8f5ff" strokeWidth="11" fill="none" strokeLinecap="round" />
        </svg>
      </div>
      <Plug x={540} y={1345 + (1 - plug) * 600} color={C.blue} />
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(540 1300) scale(${ban})`} stroke={C.red} strokeWidth="30" fill="none"><circle r="135" /><path d="M-94 -94 L94 94" /></g>
      </svg>
    </>
  );
};

const Chute: React.FC<{ item: Item }> = ({ item }) => {
  const t = useTime();
  const [hit] = item.cues;
  const slide = ramp(t, item.at + 0.05, Math.max(0.2, hit - 0.42 - item.at));
  const f = Math.min(1, Math.max(0, (t - (hit - 0.42)) / 0.42));
  const landed = t >= hit;
  const bounce = landed ? Math.abs(Math.sin((t - hit) * 13)) * 70 * Math.max(0, 1 - (t - hit) * 2.2) : 0;
  return (
    <>
      <div style={{ position: 'absolute', left: 0, top: 860, width: 560, height: 44, background: 'linear-gradient(#c98a4b,#8a5526)', borderRadius: '0 14px 14px 0' }} />
      <div style={{ position: 'absolute', left: 110, top: 900, width: 44, height: 520, background: '#7a4a20' }} />
      <div style={{ position: 'absolute', left: 0, top: 850, width: 500, height: 90, background: '#d81f2f', borderRadius: '0 10px 60px 0', opacity: 0.95 }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1400, height: 14, background: '#ffffff30' }} />
      <div style={{ position: 'absolute', left: 70 + slide * 330 + f * 160, top: 330 + f * f * 545 - bounce, transform: `rotate(${slide * 14 + f * 52 - (landed ? Math.min(1, (t - hit) * 5) * 40 : 0)}deg)`, transformOrigin: '50% 60%' }}>
        <div style={{ marginTop: 100 }}><Perso width={236} mood={landed ? 'ko' : slide > 0.35 ? 'peur' : 'content'} crackAt={hit} /></div>
      </div>
      <Eclats x={680} y={1390} at={hit} />
    </>
  );
};

const Poche: React.FC<{ item: Item }> = ({ item }) => {
  const t = useTime();
  const [sit, crac] = item.cues;
  const inn = usePop(item.at, 14);
  const s = ramp(t, sit, Math.max(0.15, crac - sit));
  const hit = usePop(crac, 8);
  const shake = t >= crac ? Math.sin((t - crac) * 70) * 22 * Math.max(0, 1 - (t - crac) * 2.5) : 0;
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translate(${shake}px, ${s * 60}px) scale(${1 + 0.06 * s}, ${1 - 0.1 * s})`, transformOrigin: '50% 80%' }}>
      <div style={{ position: 'absolute', left: 130, top: 700, width: 820, height: 760, borderRadius: '60px 60px 260px 260px', background: 'repeating-linear-gradient(48deg,#2b4f8f 0 7px,#26477f 7px 14px)', boxShadow: 'inset 0 -60px 120px #0008' }} />
      <div style={{ position: 'absolute', left: 130, top: 700, width: 820, height: 84, borderRadius: 40, background: '#1f3b6d', borderBottom: '6px dashed #e2a44a', boxSizing: 'border-box' }} />
      <div style={{ position: 'absolute', left: 375, top: 560 + (1 - inn) * -420, transform: `rotate(${3 + s * 9}deg)` }}>
        <Perso width={330} mood={t >= crac ? 'ko' : t >= sit ? 'peur' : 'content'} crackAt={crac} />
      </div>
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0 }}>
        <defs><pattern id="jean" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(48)"><rect width="14" height="14" fill="#335ca3" /><rect width="7" height="14" fill="#2d5294" /></pattern></defs>
        <path d="M320 960 H760 V1270 L540 1370 L320 1270 Z" fill="url(#jean)" stroke="#1f3b6d" strokeWidth="8" />
        <path d="M340 986 H740 V1256 L540 1346 L340 1256 Z" fill="none" stroke="#e2a44a" strokeWidth="6" strokeDasharray="20 12" />
      </svg>
      <Eclats x={540} y={900} at={crac} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1080, textAlign: 'center', transform: `scale(${hit}) rotate(-7deg)`, fontFamily: DISPLAY, fontWeight: 900, fontSize: 210, color: C.red, WebkitTextStroke: '22px #fff', paintOrder: 'stroke fill' }}>CRAC !</div>
    </div>
  );
};

export const Pieges: React.FC<Props> = ({ items }) => {
  const t = useTime();
  const idx = items.reduce((k, it, i) => (t >= it.at - 0.1 ? i : k), 0);
  const it = items[idx];
  return (
    <>
      {it.kind === 'verre' ? <Verre key={idx} item={it} /> : null}
      {it.kind === 'chute' ? <Chute key={idx} item={it} /> : null}
      {it.kind === 'poche' ? <Poche key={idx} item={it} /> : null}
      <Header top={232}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 34, marginBottom: 16 }}>
          {items.map((x, i) => <Step key={i} n={i + 1} at={x.at} current={i === idx} failAt={9999} />)}
        </div>
        <Big key={idx} at={it.at} size={98}>{it.label}</Big>
      </Header>
    </>
  );
};
