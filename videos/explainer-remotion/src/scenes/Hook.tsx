import React from 'react';
import { C, DISPLAY, FONT } from '../theme';
import { cue, enter, ramp, usePop, useVoiceTime } from '../anim';
import { Grad, Kicker, Stage } from '../components/ui';
import { Phone } from '../components/Phone';
import { IconBattery, IconContrast, IconEuro, IconLayers } from '../components/icons';

const CRITERES = [
  { label: 'Contraste', color: C.blue, Icon: IconContrast },
  { label: 'Épaisseur', color: C.violet, Icon: IconLayers },
  { label: 'Conso', color: C.green, Icon: IconBattery },
  { label: 'Budget', color: C.orange, Icon: IconEuro },
];

export const Hook: React.FC<{ start: number }> = ({ start }) => {
  const t = useVoiceTime();
  const phoneIn = usePop(start + 0.15, 14);
  const crack = ramp(t, start + 0.9, 0.7);
  const shake = crack > 0 && crack < 1 ? Math.sin(t * 90) * 6 * (1 - crack) : 0;
  const line2 = usePop(1.6);
  const key = usePop(cue('keyIdea'));
  const screen = (
    <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(160deg, ${C.blue}, ${C.violet} 60%, #1a0f2e)` }}>
      <div style={{ position: 'absolute', inset: 0, background: '#000', opacity: crack * 0.35 }} />
    </div>
  );
  return (
    <Stage
      header={
        <>
          <Kicker n="01" label="ÉCRANS iPHONE · LE BON CHOIX" color={C.blue} at={start} />
          <div style={{ ...enter(usePop(start + 0.1), 40), fontFamily: DISPLAY, fontWeight: 900, fontSize: 80, lineHeight: 1.04, color: C.text, letterSpacing: -2, marginTop: 22 }}>
            Quel écran iPhone poser ?
          </div>
          <div style={{ ...enter(line2, 30), fontFamily: DISPLAY, fontWeight: 900, fontSize: 64, lineHeight: 1.08, marginTop: 14, letterSpacing: -1 }}>
            <Grad>Celui que votre client attend.</Grad>
          </div>
        </>
      }
    >
      <div style={{ position: 'absolute', left: '50%', top: 0, transform: `translate(-50%, ${(1 - phoneIn) * 900}px) translateX(${shake}px) rotate(${(1 - phoneIn) * -12}deg)` }}>
        <Phone width={300} crack={crack} screen={screen} glow={C.violet} />
      </div>
      <div style={{ position: 'absolute', top: 680, left: 0, right: 0, display: 'flex', justifyContent: 'space-between' }}>
        {CRITERES.map(({ label, color, Icon }, i) => {
          const p = usePop(cue('icons') + i * 0.18);
          return (
            <div key={label} style={{ ...enter(p, 40), width: 214, padding: '26px 0', borderRadius: 30, background: C.card, border: `2px solid ${color}55`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <Icon color={color} size={64} />
              <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 30, color: C.text }}>{label}</div>
            </div>
          );
        })}
      </div>
      <div style={{ ...enter(key, 30), position: 'absolute', top: 920, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 38, color: C.text }}>
        L'usage du client <span style={{ color: C.green }}>&gt;</span> le stock ou le prix affiché
      </div>
    </Stage>
  );
};
