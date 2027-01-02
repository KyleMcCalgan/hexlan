import { z } from 'zod';
import type { EdgeId, HexId, VertexId } from '../../ids';
import { hexId } from '../../board/topology';
import { shores } from './shores';
import type { Scenario, ScenarioMap, Side } from './types';

export const SCENARIO_IDS = ['shores'] as const;
export const scenarioIdSchema = z.enum(SCENARIO_IDS);
export type ScenarioId = (typeof SCENARIO_IDS)[number];

export const SCENARIOS: Readonly<Record<ScenarioId, Scenario>> = { shores };

/** Two players use the map for three. */
export const mapFor = (id: ScenarioId, players: number): ScenarioMap =>
  players === 4 ? SCENARIOS[id].maps.four : SCENARIOS[id].maps.three;

export interface PlacedMap {
  /** The letter of every land hex. */
  land: Record<HexId, string>;
  sea: HexId[];
  pirate: HexId | null;
  ports: EdgeId[];
  neutrals: VertexId[];
}

const placed = new WeakMap<ScenarioMap, PlacedMap>();

/** The map on the grid, its middle at the origin. Every row is centred against the longest. */
export function placeMap(map: ScenarioMap): PlacedMap {
  const known = placed.get(map);
  if (known !== undefined) return known;
  const middle = Math.floor(map.rows.length / 2);
  const longest = Math.max(...map.rows.map((row) => row.length));
  const at = (row: number, place: number) => {
    const r = row - middle;
    // Rows next to each other are shifted by half a hex.
    const left = -Math.floor(longest / 2) + (longest - (map.rows[row]?.length ?? 0)) / 2;
    return { q: left + place - r / 2, r };
  };
  const out: PlacedMap = { land: {}, sea: [], pirate: null, ports: [], neutrals: [] };
  map.rows.forEach((row, i) => {
    Array.from(row).forEach((letter, k) => {
      const { q, r } = at(i, k);
      const hex = hexId(q, r);
      if (letter === '~' || letter === 'P') out.sea.push(hex);
      else if (letter !== '.') out.land[hex] = letter;
      if (letter === 'P') out.pirate = hex;
    });
  });
  out.ports = map.ports.map(([row, place, side]) => {
    const { q, r } = at(row, place);
    return sideOf(q, r, side);
  });
  out.neutrals = map.neutrals.map(([row, place, corner]) => {
    const { q, r } = at(row, place);
    return `v${q},${r}${corner}`;
  });
  placed.set(map, out);
  return out;
}

function sideOf(q: number, r: number, side: Side): EdgeId {
  switch (side) {
    case 'NE':
    case 'E':
    case 'SE':
      return `e${q},${r}${side}`;
    case 'SW':
      return `e${q - 1},${r + 1}NE`;
    case 'W':
      return `e${q - 1},${r}E`;
    case 'NW':
      return `e${q},${r - 1}SE`;
  }
}

export type { Scenario, ScenarioMap } from './types';
