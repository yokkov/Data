import React from 'react';
import { C, DISPLAY, FONT } from '../theme';
import { cue, enter, usePop, useVoiceTime } from '../anim';
import { Card, Grad, Kicker, Stage, Title } from '../components/ui';

const Bullet: React.FC<{ color: string; children: React.ReactNode }> = ({ color, children }) => (
  <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', fontSize: 30, fontWeight: 600, lineHeight: 1.25, marginTop: 14 }}>
    <span style={{ width: 14, height: 14, borderRadius: 7, background: color, marginTop: 11, flexShrink: 0 }} />
    <span>{children}</span>
  </div>
);

const Layer: React.FC<{ h: number; bg: string; label: string; children?: React.ReactNode }> = ({ h, bg, label, children }) => (
  <div style={{ position: 'relative', height: h, borderRadius: 12, background: bg, marginTop: 8, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    {children}
    <span style={{ position: 'relative', fontSize: 22, fontWeight: 700, color: '#fff', textShadow: '0 1px 6px #000' }}>{label}</span>
  </div>
);

const LcdDiagram: React.FC = () => {
  const t = useVoiceTime();
  return (
    <div>
      <Layer h={40} bg="#2b3340" label="Vitre + tactile" />
      <Layer h={56} bg="repeating-linear-gradient(90deg,#3a3f55 0 10px,#2a2e40 10px 20px)" label="Cristaux liquides" />
      <Layer h={70} bg={`linear-gradient(0deg, ${C.orange}, #ffcf70)`} label="Rétroéclairage">
        {[0, 1, 2, 3, 4].map((i) => {
          const y = ((t * 60 + i * 30) % 70);
          return <div key={i} style={{ position: 'absolute', left: 30 + i * 80, bottom: y, width: 4, height: 18, borderRadius: 2, background: '#fff', opacity: 0.8 }} />;
        })}
      </Layer>
    </div>
  );
};

const OledDiagram: React.FC = () => {
  const t = useVoiceTime();
  const cols = 9, rows = 4;
  return (
    <div>
      <Layer h={40} bg="#2b3340" label="Vitre + tactile" />
      <div style={{ marginTop: 8, height: 92, borderRadius: 12, background: '#000', display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 5, padding: 8 }}>
        {Array.from({ length: cols * rows }).map((_, i) => {
          const on = Math.sin(i * 12.9898 + Math.floor(t * 2.2) * 78.233) > 0.1;
          const colors = [C.red, C.green, C.blue];
          return <div key={i} style={{ borderRadius: 3, background: on ? colors[i % 3] : '#050505', boxShadow: on ? `0 0 8px ${colors[i % 3]}` : 'none' }} />;
        })}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, textAlign: 'center', marginTop: 8, color: C.muted }}>Chaque pixel s'allume seul</div>
    </div>
  );
};

const Black: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 26 }}>
    <div style={{ width: 70, height: 70, borderRadius: 16, background: color, border: `2px solid ${C.line}` }} />
    <div style={{ fontSize: 26, fontWeight: 600, color: C.muted }}>{label}</div>
  </div>
);

export const Lumiere: React.FC<{ start: number }> = ({ start }) => {
  const lcd = usePop(cue('lcd'));
  const oled = usePop(cue('oled'));
  const note = usePop(cue('oledNote'));
  return (
    <Stage
      header={
        <>
          <Kicker n="02" label="LA LUMIÈRE" color={C.orange} at={start} />
          <Title at={start}>LCD <Grad from={C.orange} to={C.yellow}>vs</Grad> OLED</Title>
          <div style={{ ...enter(usePop(start + 0.4), 20), fontFamily: FONT, fontWeight: 600, fontSize: 36, color: C.muted, marginTop: 14 }}>Deux façons de faire de la lumière</div>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 28 }}>
        <Card accent={C.orange} style={{ ...enter(lcd), flex: 1, padding: 28 }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 56, color: C.orange }}>LCD</div>
          <div style={{ marginTop: 14 }}><LcdDiagram /></div>
          <Black color="#26262b" label="Noir = gris foncé" />
          <Bullet color={C.orange}>Module plus épais</Bullet>
          <Bullet color={C.orange}>Pas de scintillement PWM : confort pour les yeux sensibles</Bullet>
        </Card>
        <Card accent={C.blue} style={{ ...enter(oled), flex: 1, padding: 28 }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 56, color: C.blue }}>OLED</div>
          <div style={{ marginTop: 14 }}><OledDiagram /></div>
          <Black color="#000" label="Noir = vraiment noir" />
          <Bullet color={C.blue}>Module plus fin</Bullet>
          <Bullet color={C.blue}>Contraste élevé, noirs profonds</Bullet>
        </Card>
      </div>
      <div style={{ ...enter(note, 20), marginTop: 30, textAlign: 'center', fontFamily: FONT, fontSize: 30, fontWeight: 600, color: C.muted }}>
        Depuis l'iPhone X, presque tous sont <b style={{ color: C.text }}>OLED</b> — sauf <b style={{ color: C.text }}>XR, 11 et SE</b>
      </div>
    </Stage>
  );
};
