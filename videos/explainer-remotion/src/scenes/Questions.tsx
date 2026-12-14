import React from 'react';
import { C, DISPLAY, FONT } from '../theme';
import { Cue, cue, enter, ramp, usePop, useVoiceTime } from '../anim';
import { Kicker, Stage, Title } from '../components/ui';
import { GAMMES } from './Gammes';

const STEPS: Array<{ q: Cue; r: Cue; label: string; hint: string; gamme: keyof typeof GAMMES; lead: string }> = [
  { q: 'q1', r: 'r1', lead: '1', label: 'Appareil récent ou revente prochaine ?', hint: '', gamme: 'relife' },
  { q: 'q2', r: 'r2', lead: '2', label: "Exigeant sur l'image ?", hint: 'photo · vidéo · jeu', gamme: 'bolt' },
  { q: 'q3', r: 'r3', lead: '3', label: '« Pièce inconnue » le gêne ?', hint: '', gamme: 'prime' },
  { q: 'q4', r: 'r4', lead: '+', label: 'Sinon : priorité au budget', hint: 'téléphone qui a déjà vécu', gamme: 'spark' },
];

export const Questions: React.FC<{ start: number }> = ({ start }) => {
  const t = useVoiceTime();
  return (
    <Stage
      header={
        <>
          <Kicker n="07" label="3 QUESTIONS, DANS L'ORDRE" color={C.blue} at={start} />
          <Title at={start} size={70}>Le 1er « oui »<br />donne la gamme</Title>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {STEPS.map((s, i) => {
          const pq = usePop(cue(s.q));
          const pr = usePop(cue(s.r), 12);
          const g = GAMMES[s.gamme];
          const line = ramp(t, cue(s.r) - 0.25, 0.3);
          const isElse = s.lead === '+';
          return (
            <React.Fragment key={s.q}>
              {i > 0 && (
                <div style={{ ...enter(pq, 0), height: 46, display: 'flex', alignItems: 'center', paddingLeft: 52, gap: 18 }}>
                  <div style={{ width: 4, height: '100%', background: C.line }} />
                  <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 22, color: C.muted }}>NON ↓</span>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <div style={{ ...enter(pq, 30), flex: 1, display: 'flex', alignItems: 'center', gap: 22, background: C.card, borderRadius: 30, padding: '24px 26px', border: `2px solid ${C.line}` }}>
                  <div style={{ width: 60, height: 60, borderRadius: 30, flexShrink: 0, background: isElse ? C.line : C.text, color: isElse ? C.text : C.bg, fontFamily: DISPLAY, fontWeight: 900, fontSize: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{s.lead}</div>
                  <div>
                    <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 32, lineHeight: 1.2, color: C.text }}>{s.label}</div>
                    {s.hint && <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 24, color: C.muted, marginTop: 4 }}>{s.hint}</div>}
                  </div>
                </div>
                <div style={{ width: 70, height: 4, background: g.color, transform: `scaleX(${line})`, transformOrigin: 'left', position: 'relative' }}>
                  <span style={{ position: 'absolute', top: -34, left: 6, fontFamily: FONT, fontWeight: 800, fontSize: 20, color: g.color, opacity: line }}>{isElse ? '' : 'OUI'}</span>
                </div>
                <div style={{ width: 230, textAlign: 'center', padding: '22px 0', borderRadius: 26, background: g.color, color: C.bg, fontFamily: DISPLAY, fontWeight: 900, fontSize: 44, opacity: Math.min(1, pr * 1.5), transform: `scale(${0.6 + 0.4 * pr})`, boxShadow: `0 0 50px ${g.color}66` }}>
                  {g.name}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </Stage>
  );
};
