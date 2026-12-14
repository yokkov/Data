import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import timing from './timing.json';

export type Cue = keyof typeof timing.cues;

/** Temps de la voix-off (secondes) pour l'image courante. */
export const useVoiceTime = (): number => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps - timing.voiceDelay;
};

export const cue = (name: Cue): number => timing.cues[name];

/** Progression 0→1 (ressort) à partir d'un instant en secondes. */
export const usePop = (at: number, damping = 18): number => {
  const { fps } = useVideoConfig();
  const t = useVoiceTime();
  return spring({ frame: Math.round((t - at) * fps), fps, config: { damping, mass: 0.7, stiffness: 140 } });
};

/** Progression linéaire 0→1 entre deux instants. */
export const ramp = (t: number, from: number, dur: number): number =>
  interpolate(t, [from, from + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

export const enter = (p: number, dy = 50): React.CSSProperties => ({
  opacity: Math.min(1, p * 1.4),
  transform: `translateY(${(1 - p) * dy}px) scale(${0.94 + 0.06 * p})`,
});
