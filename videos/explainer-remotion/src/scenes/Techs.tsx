import React from 'react';
import { C, DISPLAY, FONT } from '../theme';
import { Cue, cue, enter, usePop } from '../anim';
import { Card, Kicker, Stage, Title } from '../components/ui';

type Row = { at: Cue; name: string; sub: string; color: string; lumiere: string; noirs: string; epaisseur: string; thick: number; note: string };
const ROWS: Row[] = [
  { at: 'techLcd', name: 'LCD', sub: 'Incell · LTPS', color: C.orange, lumiere: 'Rétroéclairage', noirs: 'Gris foncé', epaisseur: 'La plus épaisse', thick: 3, note: 'LTPS : transistors plus fins → image plus nette et lumineuse' },
  { at: 'techHard', name: 'Hard OLED', sub: 'support rigide', color: C.blue, lumiere: 'Chaque pixel', noirs: 'Profonds', epaisseur: "Plus épaisse que l'origine", thick: 2, note: 'Bordure du bas parfois plus large' },
  { at: 'techSoft', name: 'Soft OLED', sub: 'support souple', color: C.green, lumiere: 'Chaque pixel', noirs: 'Profonds', epaisseur: "Proche de l'origine", thick: 1, note: "Module fin, bordure proche de l'origine" },
];

const Cell: React.FC<{ k: string; v: string }> = ({ k, v }) => (
  <div style={{ flex: 1 }}>
    <div style={{ fontSize: 22, fontWeight: 700, color: C.muted, letterSpacing: 1.5 }}>{k}</div>
    <div style={{ fontSize: 30, fontWeight: 700, marginTop: 6, lineHeight: 1.15 }}>{v}</div>
  </div>
);

const Slab: React.FC<{ thick: number; color: string }> = ({ thick, color }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: 120, alignItems: 'stretch' }}>
    {Array.from({ length: thick }).map((_, i) => (
      <div key={i} style={{ height: 16, borderRadius: 5, background: color, opacity: 1 - i * 0.25 }} />
    ))}
  </div>
);

export const Techs: React.FC<{ start: number }> = ({ start }) => (
  <Stage
    header={
      <>
        <Kicker n="03" label="TECHNOLOGIES COMPATIBLES" color={C.green} at={start} />
        <Title at={start}>LCD, Hard OLED<br />ou Soft OLED ?</Title>
      </>
    }
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      {ROWS.map((r) => {
        const p = usePop(cue(r.at));
        return (
          <Card key={r.name} accent={r.color} style={{ ...enter(p), padding: 30 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontFamily: DISPLAY, fontWeight: 900, fontSize: 54, color: r.color }}>{r.name}</span>
                <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 28, color: C.muted, marginLeft: 16 }}>{r.sub}</span>
              </div>
              <Slab thick={r.thick} color={r.color} />
            </div>
            <div style={{ display: 'flex', gap: 20, marginTop: 22 }}>
              <Cell k="LUMIÈRE" v={r.lumiere} />
              <Cell k="NOIRS" v={r.noirs} />
              <Cell k="ÉPAISSEUR" v={r.epaisseur} />
            </div>
            <div style={{ marginTop: 18, fontSize: 26, fontWeight: 600, color: C.muted }}>{r.note}</div>
          </Card>
        );
      })}
    </div>
  </Stage>
);
