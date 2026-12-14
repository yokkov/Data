import React from 'react';
import { interpolate } from 'remotion';
import { C, DISPLAY, FONT } from '../theme';
import { Cue, cue, enter, ramp, usePop, useVoiceTime } from '../anim';
import { Card, Chip, Grad, Kicker, Stage, Title } from '../components/ui';
import { Check } from '../components/icons';
import { Phone } from '../components/Phone';

const ITEMS: Array<{ at: Cue; title: string; sub: string }> = [
  { at: 'i1', title: 'Noter ce qui fonctionne', sub: 'Face ID, True Tone, luminosité auto, haut-parleur' },
  { at: 'i2', title: 'Débrancher la batterie', sub: 'Jamais de branchement sous tension' },
  { at: 'i3', title: "Garder l'ancien écran", sub: 'Pour récupérer les données True Tone' },
  { at: 'i4', title: 'Tester blanc, gris, noir', sub: 'Pixels morts, poussières, fuites de lumière' },
];

const TestScreen: React.FC = () => {
  const t = useVoiceTime();
  const g = interpolate(t, [cue('white') - 0.1, cue('gray'), cue('gray') + 0.2, cue('black'), cue('black') + 0.2], [255, 255, 128, 128, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <div style={{ position: 'absolute', inset: 0, background: `rgb(${g},${g},${g})` }} />;
};

const Outro: React.FC = () => {
  const p = usePop(cue('outro'), 16);
  const chips: Array<[string, string]> = [['« Pièce inconnue » ou « réutilisée »', C.violet], ['True Tone', C.yellow], ['Face ID', C.green], ['120 Hz', C.blue]];
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: Math.min(1, p * 1.5), transform: `scale(${0.92 + 0.08 * p})`, padding: '40px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 34, color: C.muted }}>Dans Réglages, votre client verra :</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'center', marginTop: 30 }}>
        {chips.map(([c, col], i) => {
          const pc = ramp(useVoiceTime(), cue('outro') + 0.15 * i, 0.3);
          return <Chip key={c} color={col} style={{ fontSize: 34, padding: '14px 26px', opacity: pc, transform: `translateY(${(1 - pc) * 20}px)` }}>{c}</Chip>;
        })}
      </div>
      <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 92, lineHeight: 1.02, letterSpacing: -2, marginTop: 120, color: C.text }}>
        Un conseil clair,<br /><Grad from={C.green} to={C.blue}>un client rassuré.</Grad>
      </div>
    </div>
  );
};

export const Atelier: React.FC<{ start: number }> = ({ start }) => {
  const t = useVoiceTime();
  const phone = usePop(cue('white') - 0.3);
  const hide = 1 - ramp(t, cue('outro') - 0.1, 0.35);
  return (
    <Stage
      header={
        <>
          <Kicker n="08" label="EN ATELIER" color={C.green} at={start} />
          <Title at={start}>Les bons réflexes<br />avant de rendre</Title>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 30, opacity: hide, transform: `translateY(${(1 - hide) * -40}px)` }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {ITEMS.map((it) => {
            const p = usePop(cue(it.at));
            return (
              <Card key={it.at} style={{ ...enter(p, 30), display: 'flex', gap: 20, alignItems: 'center', padding: '24px 26px' }}>
                <Check color={C.green} progress={ramp(t, cue(it.at) + 0.15, 0.4)} size={52} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 32 }}>{it.title}</div>
                  <div style={{ fontWeight: 500, fontSize: 24, color: C.muted, marginTop: 4 }}>{it.sub}</div>
                </div>
              </Card>
            );
          })}
        </div>
        <div style={{ width: 230, paddingTop: 40, ...enter(phone, 60) }}>
          <Phone width={230} screen={<TestScreen />} />
        </div>
      </div>
      <Outro />
    </Stage>
  );
};
