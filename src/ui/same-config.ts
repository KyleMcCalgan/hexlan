import type { GameConfig } from '@/engine';
import { PRESET_IDS, presetConfig } from '@/session';

function same(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((k) => same(Reflect.get(a, k), Reflect.get(b, k)));
}

/**
 * The preset these rules are, for the same number of players; null when the host changed something. The turn timer is
 * no part of a preset: choosing one leaves it as it is.
 */
export function matchingPreset(config: GameConfig): (typeof PRESET_IDS)[number] | null {
  const { turnTimer, rollSeconds, turnSeconds } = config;
  return (
    PRESET_IDS.find((id) =>
      same(
        { ...presetConfig(id, config.playerCount), turnTimer, rollSeconds, turnSeconds },
        config,
      ),
    ) ?? null
  );
}
