import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from 'remotion';
import './fonts';
import timing from './timing.json';
import { C } from './theme';
import { ramp, useVoiceTime } from './anim';
import { Background } from './components/Background';
import { Subtitles } from './components/Subtitles';
import { Hook } from './scenes/Hook';
import { Lumiere } from './scenes/Lumiere';
import { Techs } from './scenes/Techs';
import { LcdOnOled } from './scenes/LcdOnOled';
import { Decoupe } from './scenes/Decoupe';
import { Gammes } from './scenes/Gammes';
import { Questions } from './scenes/Questions';
import { Atelier } from './scenes/Atelier';

const SCENES: Record<string, React.FC<{ start: number }>> = {
  hook: Hook, lumiere: Lumiere, techs: Techs, lcdOled: LcdOnOled,
  decoupe: Decoupe, gammes: Gammes, questions: Questions, atelier: Atelier,
};
const FADE = 0.35;

const SceneSlot: React.FC<{ id: string; start: number; end: number }> = ({ id, start, end }) => {
  const t = useVoiceTime();
  const Comp = SCENES[id];
  const fadeIn = start === 0 ? 1 : ramp(t, start, FADE);
  const fadeOut = 1 - ramp(t, end - FADE / 2, FADE);
  const o = Math.min(fadeIn, fadeOut);
  return (
    <AbsoluteFill style={{ opacity: o, transform: `translateY(${(1 - fadeIn) * 30}px)` }}>
      <Comp start={start} />
    </AbsoluteFill>
  );
};

const Progress: React.FC = () => {
  const t = useVoiceTime();
  return (
    <div style={{ position: 'absolute', top: 80, left: 70, right: 70, display: 'flex', gap: 10 }}>
      {timing.scenes.map((s, i) => {
        const end = timing.scenes[i + 1]?.start ?? timing.duration;
        const p = Math.min(1, Math.max(0, (t - s.start) / (end - s.start)));
        return (
          <div key={s.id} style={{ flex: 1, height: 6, borderRadius: 3, background: C.line, overflow: 'hidden' }}>
            <div style={{ width: `${p * 100}%`, height: '100%', background: C.text }} />
          </div>
        );
      })}
    </div>
  );
};

export const Explainer: React.FC = () => {
  const { fps } = useVideoConfig();
  const t = useVoiceTime();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Background />
      {timing.scenes.map((s, i) => {
        const end = timing.scenes[i + 1]?.start ?? timing.duration + 1;
        if (t < s.start - 0.2 || t > end + 0.4) return null;
        return <SceneSlot key={s.id} id={s.id} start={s.start} end={end} />;
      })}
      <Progress />
      <Subtitles />
      <Sequence from={Math.round(timing.voiceDelay * fps)} layout="none">
        <Audio src={staticFile('voix.mp3')} />
      </Sequence>
    </AbsoluteFill>
  );
};

