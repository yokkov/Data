import { Composition } from 'remotion';
import { Explainer } from './Explainer';
import timing from './timing.json';

export const Root: React.FC = () => (
  <Composition
    id="Explainer"
    component={Explainer}
    width={1080}
    height={1920}
    fps={timing.fps}
    durationInFrames={Math.ceil((timing.duration + timing.voiceDelay) * timing.fps)}
  />
);
