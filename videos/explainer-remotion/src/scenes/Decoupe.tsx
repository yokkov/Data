import React from 'react';
import { C, DISPLAY, FONT } from '../theme';
import { cue, enter, ramp, usePop, useVoiceTime } from '../anim';
import { Card, Kicker, Stage, Title } from '../components/ui';
import { Check, IconMoon, IconSunAuto } from '../components/icons';

/** Vue zoomée du haut de l'écran : découpe, caméra et capteurs Face ID. */
const TopZoom: React.FC<{ shrink: number; dark: number }> = ({ shrink, dark }) => {
  const t = useVoiceTime();
  const W0 = 560, H0 = 150;
  const w = W0 - 150 * shrink;
  const sensors = [
    { x: 90, c: '#5b3fa0', label: 'Infrarouge' },
    { x: 190, c: '#3a3a4a', label: 'Projecteur' },
    { x: 400, c: '#1f4a8a', label: 'Caméra' },
    { x: 480, c: '#6b2a2a', label: 'Capteur' },
  ];
  const hidden = shrink > 0.6;
  return (
    <div style={{ position: 'relative', height: 520, borderRadius: '90px 90px 0 0', background: 'linear-gradient(180deg,#2a2a33,#121217)', padding: 22, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 22, borderRadius: '70px 70px 0 0', background: `linear-gradient(170deg, ${C.blue}, ${C.violet})`, filter: `brightness(${1 - 0.75 * dark})` }} />
      <div style={{ position: 'absolute', top: 70, left: '50%', width: W0, height: H0, marginLeft: -W0 / 2 }}>
        {sensors.map((s, i) => {
          const masked = hidden && (i === 0 || i === 3);
          return (
            <div key={s.label} style={{ position: 'absolute', left: s.x - 26, top: H0 / 2 - 26, width: 52, height: 52, borderRadius: 26, background: s.c, boxShadow: masked ? `0 0 0 6px ${C.red}, 0 0 40px ${C.red}` : `0 0 20px ${s.c}`, zIndex: 1 }} />
          );
        })}
        <div style={{ position: 'absolute', left: (W0 - w) / 2, top: 0, width: w, height: H0, borderRadius: 75, background: '#000000', opacity: 0.55, border: `4px ${shrink > 0 ? 'dashed' : 'solid'} ${shrink > 0 ? C.red : '#555'}`, zIndex: 2 }} />
        <div style={{ position: 'absolute', left: (W0 - w) / 2 - 140 * shrink, top: 0, width: 140 * shrink, height: H0, background: `linear-gradient(90deg, ${C.blue}, ${C.violet}00)`, filter: `brightness(${1 - 0.75 * dark})`, opacity: 0.85, zIndex: 3 }} />
        <div style={{ position: 'absolute', right: (W0 - w) / 2 - 140 * shrink, top: 0, width: 140 * shrink, height: H0, background: `linear-gradient(270deg, ${C.violet}, ${C.violet}00)`, filter: `brightness(${1 - 0.75 * dark})`, opacity: 0.85, zIndex: 3 }} />
      </div>
      <div style={{ position: 'absolute', top: 260, left: 0, right: 0, textAlign: 'center', fontFamily: DISPLAY, fontWeight: 900, fontSize: 44, color: '#fff', opacity: ramp(shrink, 0.6, 0.3) }}>
        Découpe trop petite<br /><span style={{ color: C.yellow }}>= capteur Face ID masqué</span>
      </div>
      <div style={{ position: 'absolute', bottom: 30, left: 0, right: 0, textAlign: 'center', fontSize: 26, color: '#fff9', fontFamily: FONT, fontWeight: 600, opacity: 0.6 + 0.4 * Math.sin(t * 3) * 0 }}>Caméra avant · capteurs Face ID</div>
    </div>
  );
};

const Test: React.FC<{ at: number; n: string; label: string; icon: React.ReactNode; color: string }> = ({ at, n, label, icon, color }) => {
  const p = usePop(at);
  const t = useVoiceTime();
  return (
    <Card accent={color} style={{ ...enter(p, 40), flex: 1, display: 'flex', alignItems: 'center', gap: 20, padding: 28 }}>
      {icon}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 24, fontWeight: 700, color: C.muted }}>TEST {n}</div>
        <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 36 }}>{label}</div>
      </div>
      <Check color={C.green} progress={ramp(t, at + 0.6, 0.4)} size={54} />
    </Card>
  );
};

export const Decoupe: React.FC<{ start: number }> = ({ start }) => {
  const t = useVoiceTime();
  const zoom = usePop(start + 0.1, 22);
  const shrink = ramp(t, cue('cutout'), 0.9);
  const dark = ramp(t, cue('dark'), 0.6);
  return (
    <Stage
      header={
        <>
          <Kicker n="05" label="DÉCOUPE CAMÉRA" color={C.red} at={start} />
          <Title at={start}>Découpe caméra<br />&amp; Face ID</Title>
        </>
      }
    >
      <div style={{ transform: `scale(${1.25 - 0.25 * zoom})`, transformOrigin: 'top center', opacity: zoom }}>
        <TopZoom shrink={shrink} dark={dark} />
      </div>
      <div style={{ display: 'flex', gap: 24, marginTop: 34 }}>
        <Test at={cue('light')} n="1" label="Lumière normale" color={C.yellow} icon={<IconSunAuto color={C.yellow} size={62} />} />
        <Test at={cue('dark')} n="2" label="Pénombre" color={C.violet} icon={<IconMoon color={C.violet} size={56} />} />
      </div>
      <div style={{ ...enter(usePop(cue('dark') + 0.8), 20), marginTop: 30, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 34, color: C.text }}>
        Toujours <span style={{ color: C.green }}>avant de coller</span>
      </div>
    </Stage>
  );
};
