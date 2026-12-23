import { useState } from 'react';
import type { GameConfig, GameConfigPatch, Supplies } from '@/engine';
import { t } from '@/i18n';
import { SUPPLY_RANGES, maxVictoryTarget } from '@/session';
import { useMapStore } from '@/stores';
import { Button } from '../components/Button';
import { Count, TileChoice } from '../components/Options';
import { SUPPLY_KEYS, readyMade, sameSupplies, suppliesOf, targetWith } from './supplies';

/** How much of everything there is (D-084): cards in the bank, pieces for each player, development cards. */
export function SuppliesSection({
  config,
  locked,
  update,
}: {
  config: GameConfig;
  locked: boolean;
  update: (patch: GameConfigPatch) => void;
}) {
  const maps = useMapStore((s) => s.maps);
  const saveMap = useMapStore((s) => s.save);
  /** The target before it had to come down, and after. */
  const [lowered, setLowered] = useState<{ from: number; to: number } | null>(null);
  /** The map that has just got these amounts. */
  const [kept, setKept] = useState<string | null>(null);
  const { supplies } = config;
  const { map } = config.board;
  const own = map === undefined ? undefined : maps.find((m) => m.id === map.id);

  const change = (patch: Partial<Supplies>) => {
    const to = targetWith(config, { ...supplies, ...patch });
    if (to < config.victoryTarget)
      setLowered({
        // Holding a button brings it down step by step: remember where it started.
        from: lowered?.to === config.victoryTarget ? lowered.from : config.victoryTarget,
        to,
      });
    setKept(null);
    update({ supplies: patch });
  };
  const keep = () => {
    if (map === undefined || own === undefined) return;
    const { id, ...draft } = own.map;
    saveMap({ ...draft, supplies }, id);
    // The map of the lobby carries them as well, for a guest who keeps it.
    update({ board: { map: { ...map, supplies } }, supplies });
    setKept(id);
  };

  const ready = readyMade(config);
  const differs = map !== undefined && !sameSupplies(supplies, suppliesOf(map));
  return (
    <section
      className="flex flex-col gap-2"
      data-testid="supplies"
      aria-label={t('supplies.title')}
    >
      <TileChoice
        bare
        label={t('supplies.title')}
        value={ready.find((r) => sameSupplies(r.supplies, supplies))?.id ?? null}
        locked={locked}
        tileWidth={120}
        tiles={ready.map((r) => ({
          value: r.id,
          text: t(`supplies.${r.id}`, { n: map?.tiles.length ?? 0 }),
        }))}
        onChange={(id) => {
          const chosen = ready.find((r) => r.id === id);
          if (chosen !== undefined) change(chosen.supplies);
        }}
      />
      {SUPPLY_KEYS.map((key) => (
        <Count
          key={key}
          label={t(`supplies.${key}`)}
          value={supplies[key]}
          {...SUPPLY_RANGES[key]}
          locked={locked}
          onChange={(n) => {
            change({ [key]: n });
          }}
        />
      ))}
      {locked ? null : (
        <>
          <p
            role="status"
            className="text-center text-sm text-ink-700"
            data-testid="supplies-target"
          >
            {lowered?.to === config.victoryTarget
              ? t('supplies.lowered', lowered)
              : t('supplies.most', { n: maxVictoryTarget(supplies) })}
          </p>
          {own !== undefined && differs ? (
            <div className="card-row flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <p className="min-w-0 grow basis-40 text-sm break-words">
                {t('supplies.keepNote', { name: own.map.name })}
              </p>
              <Button onClick={keep}>{t('supplies.keep')}</Button>
            </div>
          ) : null}
          {own !== undefined && !differs && kept === own.id ? (
            <p role="status" className="menu-notice text-center">
              {t('supplies.kept', { name: own.map.name })}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
