import React from 'react';
import { C, DISPLAY, FONT } from '../theme';
import { Cue, cue, enter, ramp, usePop, useVoiceTime } from '../anim';
import { Card, Grad, Kicker, Stage, Title } from '../components/ui';
import { IconBattery, IconLayers, IconSunAuto } from '../components/icons';

const POINTS: Array<{ at: Cue; n: string; title: string; text: React.ReactNode; color: string; Icon: React.FC<{ size?: number; color: string }> }> = [
  { at: 'c1', n: '1', title: 'Autonomie', color: C.green, Icon: IconBattery, text: <>Rétroéclairage toujours allumé, même sur du noir → <b>un peu plus de conso</b> en fin de journée.</> },
  { at: 'c2', n: '2', title: 'Luminosité auto', color: C.yellow, Icon: IconSunAuto, text: <>Pas prise en charge selon les références → <b>à tester avant de rendre</b> l'appareil.</> },
  { at: 'c3', n: '3', title: 'Épaisseur', color: C.violet, Icon: IconLayers, text: <>Module plus épais → <b>vérifier qu'il se plaque</b> dans le châssis avant collage.</> },
];

export const LcdOnOled: React.FC<{ start: number }> = ({ start }) => {
  const t = useVoiceTime();
  return (
    <Stage
      header={
        <>
          <Kicker n="04" label="À ANNONCER AU CLIENT" color={C.yellow} at={start} />
          <Title at={start} size={74}>Un LCD sur un<br />iPhone <Grad from={C.blue} to={C.violet}>OLED</Grad>{'\u00A0'}?</Title>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        {POINTS.map(({ at, n, title, text, color, Icon }, i) => {
          const p = usePop(cue(at));
          const next = POINTS[i + 1] ? cue(POINTS[i + 1].at) : 1e9;
          const dim = 1 - 0.35 * ramp(t, next, 0.4);
          return (
            <Card key={n} accent={color} style={{ ...enter(p, 60), opacity: Math.min(1, p * 1.4) * dim, display: 'flex', gap: 30, alignItems: 'center', padding: 34 }}>
              <div style={{ position: 'relative', width: 120, height: 120, borderRadius: 32, background: `${color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon color={color} size={70} />
                <div style={{ position: 'absolute', top: -14, left: -14, width: 50, height: 50, borderRadius: 25, background: color, color: C.bg, fontFamily: DISPLAY, fontWeight: 900, fontSize: 30, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{n}</div>
              </div>
              <div>
                <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 48, color }}>{title}</div>
                <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 31, lineHeight: 1.3, marginTop: 8, color: C.text }}>{text}</div>
              </div>
            </Card>
          );
        })}
      </div>
    </Stage>
  );
};
