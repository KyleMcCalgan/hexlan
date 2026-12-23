import type { Action, Resource } from '@/engine';
import { RESOURCE_LIST } from './format';

// What the discard screens work out for themselves, without React, so it can be tested.

type Chosen = Readonly<Record<Resource, number>>;

export const chosenTotal = (chosen: Chosen): number =>
  RESOURCE_LIST.reduce((n, r) => n + chosen[r], 0);

export const discardOf = (chosen: Chosen): Action => ({
  type: 'DISCARD',
  cards: Object.fromEntries(RESOURCE_LIST.filter((r) => chosen[r] > 0).map((r) => [r, chosen[r]])),
});
