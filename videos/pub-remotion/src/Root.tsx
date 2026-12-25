import React from 'react';
import { Composition } from 'remotion';
import example from './exemple.json';
import { Presentation, type PresentationProps } from './Presentation';
import { Pub } from './Pub';
import type { PubProps } from './types';

const FPS = 60;

export const Root: React.FC = () => (
  <>
  <Composition
    id="Presentation"
    component={Presentation}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={FPS}
    defaultProps={{ duration: 25.4, dossier: 'presentation', nom: 'Prénom', ville: 'VILLE', compte: '@compte', bio: ['Métier', 'Ville'] } satisfies PresentationProps}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.round(props.duration * FPS) })}
  />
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
  </>
);
