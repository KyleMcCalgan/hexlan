import { useState } from 'react';
import { t } from '@/i18n';
import type { GameConfigPatch } from '@/engine';
import { CONFIG_RANGES, computerSeat, maxVictoryTarget, type SessionResult } from '@/session';
import { useScreenStore, useSessionStore } from '@/stores';
import { Art } from '../art';
import { Button } from '../components/Button';
import { MenuPage } from '../components/MenuPage';
import { Stepper } from '../components/Stepper';
import { useObservable } from '../hooks/use-observable';
import {
  GROUPS,
  changedRules,
  inGroup,
  nearestStyle,
  styleForPlayers,
  type Group,
} from '../rules/compare';
import { GroupDialog } from '../rules/GroupDialog';
import { GROUP_ART, groupNow } from '../rules/now';
import { StyleDialog } from '../rules/StyleDialog';
import { s } from '../seas/text';

/**
 * The rules on one screen (D-086): the game style, players and points, and a tile for every group that says what it is
 * set to. The rules themselves are in a dialog behind their tile. Everybody but the host only reads them.
 */
export function RulesScreen() {
  const session = useSessionStore((s) => s.session);
  const picked = useSessionStore((s) => s.style);
  const setStyle = useSessionStore((s) => s.setStyle);
  const navigate = useScreenStore((s) => s.navigate);
  const lobby = useObservable(
    session?.lobby ?? { get: () => null, subscribe: () => () => undefined },
  );
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Group | 'style' | null>(null);
  const leave = () => {
    const status = session?.status.get();
    navigate(status === 'playing' || status === 'paused' || status === 'ended' ? 'game' : 'lobby');
  };
  if (session === null || lobby === null) {
    return (
      <MenuPage title={t('rules.title')} onBack={leave}>
        <p>{t('rules.unavailable')}</p>
      </MenuPage>
    );
  }
  const config = lobby.config;
  const host = session.role === 'host' ? session : null;
  const locked = host === null || lobby.status !== 'open';
  /** A game against the computer: what it does not offer is not shown. */
  const alone = computerSeat(lobby) !== null;
  const style = picked ?? nearestStyle(config, alone);
  const changed = changedRules(config, style, alone);

  const report = (r: SessionResult) => {
    setError(
      r.ok
        ? null
        : t('rules.rejected', {
            reason: r.error.code === 'REFUSED' ? r.error.reason : r.error.code,
          }),
    );
    return r.ok;
  };
  const update = (patch: GameConfigPatch) => {
    if (host !== null) void host.updateConfig(patch).then(report);
  };
  const setPlayers = async (n: 2 | 3 | 4) => {
    if (host !== null && report(await host.setPlayerCount(n))) setStyle(styleForPlayers(style, n));
  };
  /** With Seas the scenario stands in for the game style; the lobby is where it is chosen. */
  const scenario = config.seas?.scenario;
  const applyStyle = async (id: typeof style) => {
    if (host !== null && scenario !== undefined) report(await host.applyScenario(scenario));
    else if (host !== null && report(await host.applyPreset(id))) setStyle(id);
  };
  // A scenario has its own map and pieces.
  const groups = GROUPS.filter(
    (group) =>
      (!alone || group !== 'time') &&
      (scenario === undefined || (group !== 'board' && group !== 'supplies')),
  );
  const close = () => {
    setOpen(null);
    setError(null);
  };
  const notice =
    error === null ? null : (
      <p role="alert" className="menu-notice">
        {error}
      </p>
    );
  const styleText = (
    <span className="min-w-0 grow">
      <span className="block text-sm text-ink-700">
        {scenario === undefined ? t('rules.style') : s('seas')}
      </span>
      <span className="flex flex-wrap items-center gap-x-2 text-lg font-extrabold">
        {scenario === undefined ? t(`rules.preset.${style}`) : s(scenario)}
        {changed.length === 0 ? null : (
          <span className="rules-changed" data-testid="rules-changed">
            {t('rules.changed', { n: changed.length })}
          </span>
        )}
      </span>
    </span>
  );

  return (
    <MenuPage title={t('rules.title')} wide onBack={leave}>
      <div className="rules" data-testid="rules">
        {locked ? (
          <p className="rules-wide text-center text-sm text-ink-700">
            {t(alone ? 'computer.rulesFixed' : 'rules.readOnly')}
          </p>
        ) : null}
        {open === null && notice !== null ? <div className="rules-wide">{notice}</div> : null}
        <div className="rules-main">
          {locked || scenario !== undefined ? (
            <div className="card-row rules-style">{styleText}</div>
          ) : (
            <button
              type="button"
              className="card-row rules-style"
              aria-haspopup="dialog"
              onClick={() => {
                setOpen('style');
              }}
            >
              {styleText}
              <Art name="chevron" size={18} />
            </button>
          )}
          {alone ? null : (
            <fieldset className="card-row rules-box" aria-label={t('rules.playerCount')}>
              <span className="font-extrabold" aria-hidden={!locked}>
                {t('rules.playerCount')}
              </span>
              {locked ? (
                <strong className="text-lg">{config.playerCount}</strong>
              ) : (
                <span className="bar">
                  {([2, 3, 4] as const).map((n) => (
                    <label key={n}>
                      <input
                        type="radio"
                        name="players"
                        checked={config.playerCount === n}
                        onChange={() => {
                          void setPlayers(n);
                        }}
                      />
                      <span>{n}</span>
                    </label>
                  ))}
                </span>
              )}
            </fieldset>
          )}
          <div className="card-row rules-box" data-changed={changed.includes('victoryTarget')}>
            <span className="font-extrabold" aria-hidden={!locked}>
              {t('rules.victoryTarget')}
            </span>
            {locked ? (
              <strong className="text-lg">{config.victoryTarget}</strong>
            ) : (
              <Stepper
                label={t('rules.victoryTarget')}
                value={config.victoryTarget}
                min={CONFIG_RANGES.victoryTarget.min}
                max={maxVictoryTarget(config.supplies)}
                onChange={(n) => {
                  update({ victoryTarget: n });
                }}
              />
            )}
          </div>
        </div>
        <div className="rules-groups">
          {groups.map((group) => {
            const n = inGroup(changed, group).length;
            return (
              <button
                key={group}
                type="button"
                className="card-row rules-group"
                data-changed={n > 0}
                data-testid={`rules-${group}`}
                aria-haspopup="dialog"
                onClick={() => {
                  setOpen(group);
                }}
              >
                <span className="flex items-center gap-1.5">
                  <Art name={GROUP_ART[group]} size={30} />
                  <span className="leading-tight font-black">{t(`rules.group.${group}`)}</span>
                </span>
                <span className="rules-now">{groupNow(group, config, alone)}</span>
                {n === 0 ? null : (
                  <span className="rules-count">
                    <span aria-hidden="true">{n}</span>
                    <span className="sr-only">{t('rules.changed', { n })}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="rules-foot">
          {locked || changed.length === 0 ? null : (
            <Button
              large
              onClick={() => {
                void applyStyle(style);
              }}
            >
              {t('rules.reset')}
            </Button>
          )}
          {locked ? null : (
            <Button variant="primary" large onClick={leave}>
              {t('rules.done')}
            </Button>
          )}
        </div>
      </div>
      {open === 'style' ? (
        <StyleDialog
          style={style}
          alone={alone}
          onPick={(id) => {
            close();
            void applyStyle(id);
          }}
          onClose={close}
        />
      ) : open === null ? null : (
        <GroupDialog
          group={open}
          config={config}
          style={style}
          alone={alone}
          changed={changed}
          locked={locked}
          notice={notice}
          update={update}
          onClose={close}
        />
      )}
    </MenuPage>
  );
}
