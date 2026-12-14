import React from 'react';
import timing from '../timing.json';
import { C, DISPLAY } from '../theme';
import { ramp, useVoiceTime } from '../anim';

/** Sous-titres synchronisés, mot courant surligné. */
export const Subtitles: React.FC = () => {
  const t = useVoiceTime();
  const sub = timing.subs.find((s) => t >= s.s - 0.05 && t < s.e);
  if (!sub) return null;
  const p = ramp(t, sub.s - 0.05, 0.15);
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 1600, display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          opacity: p, transform: `translateY(${(1 - p) * 14}px)`, background: '#000000B0', border: `1px solid ${C.line}`,
          borderRadius: 28, padding: '20px 34px', textAlign: 'center', fontFamily: DISPLAY, fontWeight: 900, fontSize: 52,
          lineHeight: 1.18, color: C.text, maxWidth: 960,
        }}
      >
        {sub.words.map((w, i) => {
          const next = sub.words[i + 1]?.s ?? sub.e;
          const active = t >= w.s && t < next;
          const said = t >= w.s;
          return (
            <span key={i} style={{ color: active ? C.yellow : said ? C.text : '#ffffff70' }}>
              {w.w}{i < sub.words.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
};
