import React from 'react';
import { Composition, Still, registerRoot } from 'remotion';
import { BerthFilm, Thumbnail } from './film';

export const FPS = 30;
export const DURATION = 4452;

export const Root: React.FC = () => (
  <>
    <Composition id="Main" component={BerthFilm} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
    <Still id="Thumbnail" component={Thumbnail} width={1920} height={1080} />
  </>
);

registerRoot(Root);
