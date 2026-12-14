import React from 'react';
import { C, DISPLAY, FONT } from '../theme';
import { Cue, cue, enter, ramp, usePop, useVoiceTime } from '../anim';
import { Card, Kicker, Stage, Title } from '../components/ui';

export const GAMMES = {
  relife: { name: 'ReLife', color: C.green, tag: "L'écran d'origine Apple", points: ['Dalle, tactile, polariseur d\'origine', 'Vitre neuve'] },
  bolt: { name: 'BOLT', color: C.blue, tag: 'Le meilleur compatible', points: ['True Tone récupérable*', 'Garanti à vie'] },
  spark: { name: 'SPARK', color: C.orange, tag: 'LCD LTPS accessible', points: ['Téléphone qui a déjà vécu', 'Garanti à vie'] },
  prime: { name: 'PRIME', color: C.violet, tag: "Puce d'origine reprogrammée", points: ['Soft OLED ou LTPS', '« Pièce réutilisée »'] },
} as const;

export const Gammes: React.FC<{ start: number }> = ({ start }) => {
  const t = useVoiceTime();
  const swap = ramp(t, cue('primeMsg') + 0.9, 0.5);
  const msg = usePop(cue('primeMsg'));
  return (
    <Stage
      header={
        <>
          <Kicker n="06" label="LES GAMMES" color={C.violet} at={start} />
          <Title at={start}>ReLife, BOLT,<br />SPARK, PRIME</Title>
        </>
      }
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {(Object.keys(GAMMES) as Array<keyof typeof GAMMES>).map((k) => {
          const g = GAMMES[k];
          const p = usePop(cue(k as Cue));
          return (
            <Card key={k} accent={g.color} style={{ ...enter(p, 50), padding: 30, minHeight: 330 }}>
              <div style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 60, color: g.color }}>{g.name}</div>
              <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 30, marginTop: 6 }}>{g.tag}</div>
              {g.points.map((pt) => (
                <div key={pt} style={{ fontSize: 26, fontWeight: 600, color: C.muted, marginTop: 14, display: 'flex', gap: 10 }}>
                  <span style={{ color: g.color }}>●</span>{pt}
                </div>
              ))}
            </Card>
          );
        })}
      </div>
      <div style={{ ...enter(msg, 30), marginTop: 34, background: C.card2, borderRadius: 30, padding: '26px 34px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: FONT, border: `2px solid ${C.line}` }}>
        <div style={{ fontSize: 30, fontWeight: 600, color: C.muted }}>Réglages › Historique</div>
        <div style={{ position: 'relative', height: 44, width: 400, textAlign: 'right', fontSize: 34, fontWeight: 700 }}>
          <span style={{ position: 'absolute', right: 0, opacity: 1 - swap, color: C.red, transform: `translateY(${-swap * 30}px)` }}>Pièce inconnue</span>
          <span style={{ position: 'absolute', right: 0, opacity: swap, color: C.green, transform: `translateY(${(1 - swap) * 30}px)` }}>Pièce réutilisée ✓</span>
        </div>
      </div>
      <div style={{ ...enter(msg, 10), marginTop: 18, fontSize: 22, color: C.muted, fontFamily: FONT, textAlign: 'center' }}>* sur la plupart des modèles · avec PRIME, après l'Assistant de réparation iOS</div>
    </Stage>
  );
};
