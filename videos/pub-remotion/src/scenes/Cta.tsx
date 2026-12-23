import React from 'react';
import { Big, C, DISPLAY, Header, Phone, ramp, usePop, useTime } from '../lib';
import type { Scene } from '../types';

type Props = Extract<Scene, { type: 'cta' }>;

const Bubble: React.FC<{ at: number; text: string }> = ({ at, text }) => {
  const p = usePop(at, 12);
  return (
    <div style={{ alignSelf: 'flex-end', transformOrigin: '100% 100%', transform: `scale(${p})`, opacity: Math.min(1, p * 2), background: C.blue, color: '#fff', borderRadius: '40px 40px 10px 40px', padding: '24px 34px', fontFamily: DISPLAY, fontWeight: 800, fontSize: 44, whiteSpace: 'nowrap' }}>{text}</div>
  );
};

export const Cta: React.FC<Props> = ({ start, title, accent, bubbles, badge, city }) => {
  const t = useTime();
  const p = usePop(start, 15);
  const last = bubbles[bubbles.length - 1].at;
  const send = usePop(last + 0.7, 9);
  const tag = usePop(start + 0.9, 13);
  const press = 1 + 0.06 * Math.sin(t * 9) * ramp(t, last + 0.7, 0.4);
  return (
    <>
      <Header>
        <Big at={start} size={124}>{title}</Big>
        <Big at={start + 0.3} size={124} color={C.yellow}>{accent}</Big>
      </Header>
      <div style={{ position: 'absolute', left: 275, top: 545, transform: `translateY(${(1 - p) * 700}px)` }}>
        <Phone width={530} glow={C.blue}>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(170deg,#16224d,#070b1a)', display: 'flex', flexDirection: 'column', gap: 26, padding: '130px 34px 0' }}>
            {bubbles.map((b) => <Bubble key={b.text} {...b} />)}
            <div style={{ alignSelf: 'flex-end', transform: `scale(${send * press})`, width: 118, height: 118, borderRadius: 59, background: C.yellow, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
              <svg width="62" height="62" viewBox="0 0 24 24"><path d="M12 20V5M5 11.5 12 4.5l7 7" fill="none" stroke={C.dark} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
          </div>
        </Phone>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1190, display: 'flex', justifyContent: 'center', transform: `scale(${tag})`, opacity: Math.min(1, tag * 2) }}>
        <div style={{ background: C.yellow, color: C.dark, borderRadius: 44, padding: '26px 50px', textAlign: 'center', fontFamily: DISPLAY, fontWeight: 900, boxShadow: '0 30px 70px #000b' }}>
          <div style={{ fontSize: 58, letterSpacing: -1 }}>{badge}</div>
          <div style={{ fontSize: 44, marginTop: 2 }}>{city}</div>
        </div>
      </div>
    </>
  );
};
