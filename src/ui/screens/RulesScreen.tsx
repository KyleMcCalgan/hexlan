import { useState, type ReactNode } from 'react';
import type { GameConfigPatch } from '@/engine';
import { t, type StringKey } from '@/i18n';
import { CONFIG_RANGES, PRESET_IDS } from '@/session';
import { useScreenStore, useSessionStore } from '@/stores';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { useObservable } from '../hooks/use-observable';

export function RulesScreen() {
  const session = useSessionStore((s) => s.session);
  const navigate = useScreenStore((s) => s.navigate);
  const lobby = useObservable(
    session?.lobby ?? { get: () => null, subscribe: () => () => undefined },
  );
  const [error, setError] = useState<string | null>(null);
  const back = (
    <Button
      onClick={() => {
        const status = session?.status.get();
        navigate(
          status === 'playing' || status === 'paused' || status === 'ended' ? 'game' : 'lobby',
        );
      }}
    >
      {t('common.back')}
    </Button>
  );
  if (session === null || lobby === null) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
        <p>{t('rules.unavailable')}</p>
        {back}
      </main>
    );
  }
  const config = lobby.config;
  const host = session.role === 'host' ? session : null;
  const locked = host === null || lobby.status !== 'open';

  const update = (patch: GameConfigPatch) => {
    if (host === null) return;
    void host.updateConfig(patch).then((r) => {
      setError(
        r.ok
          ? null
          : t('rules.rejected', {
              reason: r.error.code === 'REFUSED' ? r.error.reason : r.error.code,
            }),
      );
    });
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">{t('rules.title')}</h1>
      {locked ? <p>{t('rules.readOnly')}</p> : null}
      {error === null ? null : <p role="alert">{error}</p>}

      <Panel title={t('rules.preset')}>
        <div className="flex flex-wrap gap-2">
          {PRESET_IDS.map((id) => (
            <Button
              key={id}
              disabledReason={locked ? t('rules.readOnly') : undefined}
              onClick={() => {
                void host?.applyPreset(id).then((r) => {
                  setError(
                    r.ok
                      ? null
                      : t('rules.rejected', {
                          reason: r.error.code === 'REFUSED' ? r.error.reason : r.error.code,
                        }),
                  );
                });
              }}
            >
              {t(`rules.preset.${id}`)}
            </Button>
          ))}
        </div>
      </Panel>

      <Panel>
        <Choice
          label={t('rules.playerCount')}
          value={String(config.playerCount)}
          disabled={locked}
          options={[
            ['2', t('rules.playerCount.2')],
            ['3', '3'],
            ['4', '4'],
          ]}
          onChange={(v) => {
            update({ playerCount: Number(v) as 2 | 3 | 4 });
          }}
        />
        <Choice
          label={t('rules.seatOrder')}
          value={config.seatOrderMode}
          disabled={locked}
          options={[
            ['random', t('rules.seatOrder.random')],
            ['lobby', t('rules.seatOrder.lobby')],
          ]}
          onChange={(v) => {
            update({ seatOrderMode: v as 'lobby' | 'random' });
          }}
        />
        <Choice
          label={t('rules.boardLayout')}
          value={config.board.layout}
          disabled={locked}
          options={[
            ['random', t('rules.boardLayout.random')],
            ['beginner', t('rules.boardLayout.beginner')],
          ]}
          onChange={(v) => {
            update({ board: { layout: v as 'random' | 'beginner' } });
          }}
        />
        <Choice
          label={t('rules.boardBalance')}
          value={config.board.balance}
          disabled={locked}
          options={[
            ['standard', t('rules.boardBalance.standard')],
            ['strict', t('rules.boardBalance.strict')],
          ]}
          onChange={(v) => {
            update({ board: { balance: v as 'standard' | 'strict' } });
          }}
        />
        <Number_
          label={t('rules.victoryTarget')}
          value={config.victoryTarget}
          range={CONFIG_RANGES.victoryTarget}
          disabled={locked}
          onChange={(n) => {
            update({ victoryTarget: n });
          }}
        />
        <Number_
          label={t('rules.discardLimit')}
          value={config.discardLimit}
          range={CONFIG_RANGES.discardLimit}
          disabled={locked}
          onChange={(n) => {
            update({ discardLimit: n });
          }}
        />
        <Choice
          label={t('rules.startingMode')}
          value={config.startingMode}
          disabled={locked}
          options={[
            ['standard', t('rules.startingMode.standard')],
            ['fixedHand', t('rules.startingMode.fixedHand')],
          ]}
          onChange={(v) => {
            update({ startingMode: v as 'standard' | 'fixedHand' });
          }}
        />
        {config.fixedHand === undefined ? null : (
          <fieldset className="flex flex-col gap-2">
            <legend className="font-bold">{t('rules.fixedHand')}</legend>
            {(Object.keys(config.fixedHand) as (keyof typeof config.fixedHand)[]).map((r) => (
              <Number_
                key={r}
                label={t(`resource.${r}` as StringKey)}
                value={config.fixedHand?.[r] ?? 0}
                range={{ min: 0, max: 19 }}
                disabled={locked}
                onChange={(n) => {
                  update({ fixedHand: { [r]: n } });
                }}
              />
            ))}
          </fieldset>
        )}
        <Choice
          label={t('rules.friendlyRobber')}
          value={config.friendlyRobber ? 'on' : 'off'}
          disabled={locked}
          options={[
            ['off', t('common.off')],
            ['on', t('common.on')],
          ]}
          onChange={(v) => {
            update({ friendlyRobber: v === 'on' });
          }}
        />
        <Choice
          label={t('rules.tradeMode')}
          value={config.tradeMode}
          disabled={locked}
          options={[
            ['standard', t('rules.tradeMode.standard')],
            ['bankOnly', t('rules.tradeMode.bankOnly')],
          ]}
          onChange={(v) => {
            update({ tradeMode: v as 'standard' | 'bankOnly' });
          }}
        />
        <Number_
          label={t('rules.longestRoadMin')}
          value={config.longestRoadMin}
          range={CONFIG_RANGES.longestRoadMin}
          disabled={locked}
          onChange={(n) => {
            update({ longestRoadMin: n });
          }}
        />
        <Number_
          label={t('rules.largestArmyMin')}
          value={config.largestArmyMin}
          range={CONFIG_RANGES.largestArmyMin}
          disabled={locked}
          onChange={(n) => {
            update({ largestArmyMin: n });
          }}
        />
        {config.twoPlayer === undefined ? null : (
          <Choice
            label={t('rules.twoPlayerBankRate')}
            value={String(config.twoPlayer.bankRate)}
            disabled={locked}
            options={[
              ['3', t('rules.twoPlayerBankRate.3')],
              ['4', t('rules.twoPlayerBankRate.4')],
            ]}
            onChange={(v) => {
              update({ twoPlayer: { bankRate: Number(v) as 3 | 4 } });
            }}
          />
        )}
      </Panel>
      {back}
    </main>
  );
}

function Choice({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  disabled: boolean;
  onChange: (value: string) => void;
}): ReactNode {
  return (
    <label className="flex flex-col gap-1 font-bold">
      {label}
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="min-h-11 border border-ink-900/40 px-2 font-normal"
      >
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Number_({
  label,
  value,
  range,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  range: { min: number; max: number };
  disabled: boolean;
  onChange: (value: number) => void;
}): ReactNode {
  const options: [string, string][] = [];
  for (let n = range.min; n <= range.max; n += 1) options.push([String(n), String(n)]);
  return (
    <Choice
      label={label}
      value={String(value)}
      options={options}
      disabled={disabled}
      onChange={(v) => {
        onChange(Number(v));
      }}
    />
  );
}
