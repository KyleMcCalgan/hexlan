import { useState } from 'react';
import type { GameConfigPatch, Resource } from '@/engine';
import { t } from '@/i18n';
import {
  CONFIG_RANGES,
  PRESET_IDS,
  baseBankRate,
  matchingPreset,
  maxVictoryTarget,
  type SessionResult,
} from '@/session';
import { useScreenStore, useSessionStore } from '@/stores';
import { Button } from '../components/Button';
import { MenuPage } from '../components/MenuPage';
import { Count, Fold, TileChoice, Toggle } from '../components/Options';
import { RESOURCE_LIST } from '../game/format';
import { useObservable } from '../hooks/use-observable';
import { SuppliesSection } from '../rules/SuppliesSection';

export function RulesScreen() {
  const session = useSessionStore((s) => s.session);
  const navigate = useScreenStore((s) => s.navigate);
  const lobby = useObservable(
    session?.lobby ?? { get: () => null, subscribe: () => () => undefined },
  );
  const [error, setError] = useState<string | null>(null);
  const leave = () => {
    const status = session?.status.get();
    navigate(status === 'playing' || status === 'paused' || status === 'ended' ? 'game' : 'lobby');
  };
  if (session === null || lobby === null) {
    return (
      <MenuPage title={t('rules.title')}>
        <p>{t('rules.unavailable')}</p>
        <Button onClick={leave}>{t('common.back')}</Button>
      </MenuPage>
    );
  }
  const config = lobby.config;
  const host = session.role === 'host' ? session : null;
  const locked = host === null || lobby.status !== 'open';

  const report = (r: SessionResult) => {
    setError(
      r.ok
        ? null
        : t('rules.rejected', {
            reason: r.error.code === 'REFUSED' ? r.error.reason : r.error.code,
          }),
    );
  };
  const update = (patch: GameConfigPatch) => {
    if (host !== null) void host.updateConfig(patch).then(report);
  };

  const hand = config.fixedHand;
  const handSize = hand === undefined ? 0 : RESOURCE_LIST.reduce((sum, r) => sum + hand[r], 0);

  const seconds = (n: number) => t('rules.seconds', { n });
  /** The host picks from a few times; the rule itself allows any in its range. */
  const times = (list: number[], now: number) =>
    [...new Set([...list, now])]
      .sort((a, b) => a - b)
      .map((n) => ({ value: String(n), text: seconds(n) }));

  /** Trade rates to choose from, `min` to `max`. */
  const rates = (min: number, max: number) =>
    Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => ({
      value: String(n),
      text: t('rules.rate', { n }),
    }));

  const more = (
    <>
      <TileChoice
        label={t('rules.seatOrder')}
        value={config.seatOrderMode}
        locked={locked}
        tileWidth={120}
        tiles={[
          { value: 'random', text: t('rules.seatOrder.random') },
          { value: 'lobby', text: t('rules.seatOrder.lobby') },
        ]}
        onChange={(v) => {
          update({ seatOrderMode: v as 'lobby' | 'random' });
        }}
      />
      <TileChoice
        label={t('rules.boardLayout')}
        value={config.board.layout}
        locked={locked}
        tileWidth={120}
        tiles={[
          { value: 'random', text: t('rules.boardLayout.random') },
          { value: 'beginner', text: t('rules.boardLayout.beginner') },
        ]}
        onChange={(v) => {
          update({ board: { layout: v as 'random' | 'beginner' } });
        }}
      />
      <TileChoice
        label={t('rules.boardBalance')}
        value={config.board.balance}
        locked={locked}
        tileWidth={120}
        tiles={[
          { value: 'standard', text: t('rules.boardBalance.standard') },
          { value: 'strict', text: t('rules.boardBalance.strict') },
        ]}
        onChange={(v) => {
          update({ board: { balance: v as 'standard' | 'strict' } });
        }}
      />
      <TileChoice
        label={t('rules.startingMode')}
        value={config.startingMode}
        locked={locked}
        tileWidth={120}
        tiles={[
          { value: 'standard', text: t('rules.startingMode.standard') },
          { value: 'fixedHand', text: t('rules.startingMode.fixedHand') },
        ]}
        onChange={(v) => {
          update({ startingMode: v as 'standard' | 'fixedHand' });
        }}
      />
      {hand === undefined ? null : (
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="group-title">{t('rules.fixedHand')}</legend>
          {RESOURCE_LIST.map((r: Resource) => (
            <Count
              key={r}
              label={t(`resource.${r}`)}
              value={hand[r]}
              // Somebody has to start with something, and the bank must be able to pay every player.
              min={handSize === hand[r] ? Math.min(1, hand[r]) : 0}
              max={Math.floor(config.supplies.bank / config.playerCount)}
              locked={locked}
              onChange={(n) => {
                update({ fixedHand: { [r]: n } });
              }}
            />
          ))}
        </fieldset>
      )}
      <Count
        label={t('rules.discardLimit')}
        note={t('rules.discardLimit.note', {
          n: config.discardLimit,
          more: config.discardLimit + 1,
        })}
        value={config.discardLimit}
        {...CONFIG_RANGES.discardLimit}
        locked={locked}
        onChange={(n) => {
          update({ discardLimit: n });
        }}
      />
      <Count
        label={t('rules.longestRoadMin')}
        value={config.longestRoadMin}
        {...CONFIG_RANGES.longestRoadMin}
        locked={locked}
        onChange={(n) => {
          update({ longestRoadMin: n });
        }}
      />
      <Count
        label={t('rules.largestArmyMin')}
        value={config.largestArmyMin}
        {...CONFIG_RANGES.largestArmyMin}
        locked={locked}
        onChange={(n) => {
          update({ largestArmyMin: n });
        }}
      />
      {config.twoPlayer === undefined ? null : (
        <TileChoice
          label={t('rules.twoPlayerBankRate')}
          value={String(config.twoPlayer.bankRate)}
          locked={locked}
          tileWidth={64}
          tiles={rates(3, 4)}
          onChange={(v) => {
            update({ twoPlayer: { bankRate: Number(v) as 3 | 4 } });
          }}
        />
      )}
      {/* Only what is allowed: never worse than the bank, nor one resource worse than any. */}
      <TileChoice
        label={t('rules.portRate.generic')}
        value={String(config.portRates.generic)}
        locked={locked}
        tileWidth={64}
        tiles={rates(CONFIG_RANGES.genericPortRate.min, baseBankRate(config))}
        onChange={(v) => {
          update({ portRates: { generic: Number(v) } });
        }}
      />
      <TileChoice
        label={t('rules.portRate.specific')}
        value={String(config.portRates.specific)}
        locked={locked}
        tileWidth={64}
        tiles={rates(CONFIG_RANGES.specificPortRate.min, config.portRates.generic)}
        onChange={(v) => {
          update({ portRates: { specific: Number(v) } });
        }}
      />
      <SuppliesSection config={config} locked={locked} update={update} />
    </>
  );

  return (
    <MenuPage title={t('rules.title')}>
      {locked ? <p className="text-center text-sm text-ink-700">{t('rules.readOnly')}</p> : null}
      {error === null ? null : (
        <p role="alert" className="menu-notice menu-sticky">
          {error}
        </p>
      )}
      <div className={`flex flex-col ${locked ? 'gap-2' : 'gap-4'}`} data-testid="rules">
        <div className="flex flex-col gap-2">
          <TileChoice
            label={t('rules.playerCount')}
            value={String(config.playerCount)}
            locked={locked}
            tileWidth={64}
            tiles={['2', '3', '4'].map((n) => ({ value: n, text: n }))}
            onChange={(v) => {
              if (host !== null) void host.setPlayerCount(Number(v) as 2 | 3 | 4).then(report);
            }}
          />
          {config.playerCount === 2 ? (
            <p className="text-center text-sm text-ink-700">{t('rules.playerCount.2')}</p>
          ) : null}
        </div>
        <Count
          label={t('rules.victoryTarget')}
          value={config.victoryTarget}
          min={CONFIG_RANGES.victoryTarget.min}
          max={maxVictoryTarget(config.supplies)}
          centred
          locked={locked}
          onChange={(n) => {
            update({ victoryTarget: n });
          }}
        />
        <div className="flex flex-col gap-2">
          <Toggle
            label={t('rules.friendlyRobber')}
            note={t('rules.friendlyRobber.note')}
            checked={config.friendlyRobber}
            states={[t('common.off'), t('common.on')]}
            locked={locked}
            onChange={(on) => {
              update({ friendlyRobber: on });
            }}
          />
          <Toggle
            label={t('rules.tradeMode')}
            note={t('rules.tradeMode.note')}
            checked={config.tradeMode === 'standard'}
            states={[t('rules.tradeMode.bankOnly'), t('rules.tradeMode.standard')]}
            locked={locked}
            onChange={(on) => {
              update({ tradeMode: on ? 'standard' : 'bankOnly' });
            }}
          />
          <Toggle
            label={t('rules.timer')}
            note={t('rules.timer.note')}
            checked={config.turnTimer}
            states={[t('common.off'), t('common.on')]}
            locked={locked}
            onChange={(on) => {
              update({ turnTimer: on });
            }}
          />
          {config.turnTimer ? (
            <>
              <TileChoice
                label={t('rules.rollSeconds')}
                value={String(config.rollSeconds)}
                locked={locked}
                tileWidth={64}
                tiles={times([5, 7, 10, 15], config.rollSeconds)}
                onChange={(v) => {
                  update({ rollSeconds: Number(v) });
                }}
              />
              <TileChoice
                label={t('rules.turnSeconds')}
                value={String(config.turnSeconds)}
                locked={locked}
                tileWidth={64}
                tiles={times([30, 60, 90, 120], config.turnSeconds)}
                onChange={(v) => {
                  update({ turnSeconds: Number(v) });
                }}
              />
            </>
          ) : null}
        </div>
        <TileChoice
          label={t('rules.preset')}
          value={matchingPreset(config)}
          locked={locked}
          tiles={PRESET_IDS.map((id) => ({ value: id, text: t(`rules.preset.${id}`) }))}
          onChange={(v) => {
            const id = PRESET_IDS.find((p) => p === v);
            if (host !== null && id !== undefined) void host.applyPreset(id).then(report);
          }}
        />
        {locked ? (
          more
        ) : (
          <Fold title={t('rules.more')} testId="more-rules">
            {more}
          </Fold>
        )}
      </div>
      <Button variant="primary" large onClick={leave}>
        {locked ? t('common.back') : t('rules.done')}
      </Button>
    </MenuPage>
  );
}
