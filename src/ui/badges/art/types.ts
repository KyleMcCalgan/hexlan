import type { ReactNode } from 'react';
import type { BadgeId, Grade } from '@/badges';
import type { Flyer } from '@/stores';

/** One badge as the pictures need it. */
export interface BadgePick {
  id: BadgeId;
  grade: Grade;
  count: number;
}

/** What a scene is drawn with. `uid` is unique on the page, for gradients. */
export interface SceneProps {
  g: Grade;
  uid: string;
  /** Who flew the best run, for the badge of the hidden game. */
  flyer?: Flyer | undefined;
}

/** A scene in three layers, in the coordinates of the tile: the middle is 0 0, the window reaches 43 up and down. */
export interface Scene {
  /** Where the sea meets the sky. */
  horizon: number;
  /** Behind the frame, cut off by it. */
  inside: ReactNode;
  /** Above the light of the day: what glows by itself. */
  lights?: ReactNode;
  /** In front of the frame; it may stick out a little. */
  over?: ReactNode;
}
export type DrawScene = (props: SceneProps) => Scene;
