import type { Terrain } from '../../ids';

/**
 * A scenario as data (ADR-016). Sizes, mixes and special rules are the published ones; the arrangement is our own.
 */
export interface ScenarioMap {
  /** Each row of the map from west to east, one letter for each hex: `~` sea, `P` the pirate's place, letters are land. */
  rows: readonly string[];
  /** Parts of the land, each with terrain and numbers of its own, dealt at random over its letters. */
  pools: readonly Pool[];
  /** Harbours: row and place in the row (both from 0) of the land tile, and the side they face. */
  ports: readonly (readonly [row: number, place: number, side: Side])[];
  genericPorts: number;
  /** With the published rules for two: where the two neutral colours begin, as a corner of a land tile. */
  neutrals: readonly (readonly [row: number, place: number, corner: 'N' | 'S'])[];
}

export type Side = 'NE' | 'E' | 'SE' | 'SW' | 'W' | 'NW';

export interface Pool {
  letters: string;
  terrain: Partial<Record<Terrain, number>>;
  tokens: readonly number[];
}

export interface Scenario {
  victoryTarget: number;
  /** For three players (and two) and for four. */
  maps: { three: ScenarioMap; four: ScenarioMap };
  /** Letters of the land where everybody begins. */
  start: string;
  /** Points for a player's first settlement on each other island, by its letter. */
  islandBonus: number;
}
