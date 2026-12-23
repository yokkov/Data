import React from 'react';
import { Composition } from 'remotion';
import example from './exemple.json';
import { Pub } from './Pub';
import type { PubProps } from './types';

const FPS = 60;

export const Root: React.FC = () => (
  <Composition
    id="Pub"
    component={Pub}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={FPS}
    defaultProps={example as unknown as PubProps}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.round(props.duration * FPS) })}
  />
);
