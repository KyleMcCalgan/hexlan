import type { ReactNode } from 'react';
import type { GameConfig, GameConfigPatch, PresetId, Resource } from '@/engine';
import { t } from '@/i18n';
import { CONFIG_RANGES, baseBankRate } from '@/session';
import { Dialog } from '../components/Dialog';
import { Bar, Count, Toggle } from '../components/Options';
import { RESOURCE_LIST } from '../game/format';
import { BoardChoice } from '../maps/BoardChoice';
import { normalRules, type Group, type RuleId } from './compare';
import { SuppliesSection } from './SuppliesSection';

interface GroupProps {
  config: GameConfig;
  /** What the game style would have. */
  normal: GameConfig;
  changed: readonly RuleId[];
  locked: boolean;
  /** Against the computer: no trading between players to choose. */
  alone: boolean;
  update: (patch: GameConfigPatch) => void;
}

/** The rules of one group, and nothing else. A rule that differs from the game style says what it would be there. */
export function GroupDialog({
  group,
  config,
  style,
  changed,
  locked,
  alone,
  notice,
  update,
  onClose,
}: Omit<GroupProps, 'normal'> & {
  group: Group;
  style: PresetId;
  notice: ReactNode;
  onClose: () => void;
}) {
  const normal = normalRules(config, style, alone);
  const props = { config, normal, changed, locked, alone, update };
  return (
    <Dialog title={t(`rules.group.${group}`)} onClose={onClose} testId="rules-dialog">
      {notice}
      {group === 'board' ? <BoardRules {...props} /> : null}
      {group === 'start' ? <StartRules {...props} /> : null}
      {group === 'time' ? <TimeRules {...props} /> : null}
      {group === 'trade' ? <TradeRules {...props} /> : null}
      {group === 'robber' ? <RobberRules {...props} /> : null}
      {group === 'supplies' ? (
        <SuppliesSection config={config} locked={locked} update={update} />
      ) : null}
    </Dialog>
  );
}

/** Marks one rule when the host has changed it. */
function Rule({
  id,
  changed,
  normally,
  children,
}: {
  id: RuleId;
  changed: readonly RuleId[];
  normally: string | number;
  children: ReactNode;
}) {
  const on = changed.includes(id);
  return (
    <div className="rule" data-changed={on}>
      {children}
      {on ? <p className="rule-normally">{t('rules.normally', { value: normally })}</p> : null}
    </div>
  );
}

const onOff = (on: boolean) => t(on ? 'common.on' : 'common.off');
const rate = (n: number) => t('rules.rate', { n });
const seconds = (n: number) => t('rules.seconds', { n });
const range = (min: number, max: number) =>
  Array.from({ length: max - min + 1 }, (_, i) => min + i);
const options = (list: readonly number[], text: (n: number) => string) =>
  list.map((n) => ({ value: String(n), text: text(n) }));
/** The host picks from a few times; the rule itself allows any in its range. */
const times = (list: readonly number[], now: number) =>
  options(
    [...new Set([...list, now])].sort((a, b) => a - b),
    seconds,
  );

function BoardRules({ config, normal, changed, locked, update }: GroupProps) {
  const some = config.board.map?.fogged?.length ?? 0;
  return (
    <>
      <BoardChoice board={config.board} locked={locked} update={update} />
      <Rule
        id="terrainApart"
        changed={changed}
        normally={onOff(normal.board.terrainApart === true)}
      >
        <Toggle
          label={t('rules.terrainApart')}
          note={t('rules.terrainApart.note')}
          checked={config.board.terrainApart === true}
          states={[t('common.off'), t('common.on')]}
          locked={locked}
          onChange={(on) => {
            update({ board: { terrainApart: on } });
          }}
        />
      </Rule>
      {some === 0 ? null : (
        <p className="text-sm font-bold" data-testid="map-fog">
          {t(some === 1 ? 'rules.fogMap.one' : 'rules.fogMap', { n: some })}
        </p>
      )}
      <Rule id="fogTiles" changed={changed} normally={onOff(normal.board.fog?.tiles === true)}>
        <Toggle
          label={t('rules.fogTiles')}
          note={t('rules.fogTiles.note')}
          checked={config.board.fog?.tiles === true}
          states={[t('common.off'), t('common.on')]}
          locked={locked}
          onChange={(on) => {
            update({ board: { fog: { tiles: on } } });
          }}
        />
      </Rule>
      <Rule id="fogNumbers" changed={changed} normally={onOff(normal.board.fog?.numbers === true)}>
        <Toggle
          label={t('rules.fogNumbers')}
          note={t('rules.fogNumbers.note')}
          checked={config.board.fog?.numbers === true}
          states={[t('common.off'), t('common.on')]}
          locked={locked}
          onChange={(on) => {
            update({ board: { fog: { numbers: on } } });
          }}
        />
      </Rule>
      <Rule
        id="boardBalance"
        changed={changed}
        normally={t(`rules.boardBalance.${normal.board.balance}`)}
      >
        <Bar
          label={t('rules.boardBalance')}
          note={t('rules.boardBalance.note')}
          value={config.board.balance}
          locked={locked}
          options={(['strict', 'standard'] as const).map((value) => ({
            value,
            text: t(`rules.boardBalance.${value}`),
          }))}
          onChange={(v) => {
            update({ board: { balance: v as 'standard' | 'strict' } });
          }}
        />
      </Rule>
    </>
  );
}

function StartRules({ config, normal, changed, locked, update }: GroupProps) {
  const hand = config.fixedHand;
  const handSize = hand === undefined ? 0 : RESOURCE_LIST.reduce((sum, r) => sum + hand[r], 0);
  return (
    <>
      <Rule
        id="seatOrder"
        changed={changed}
        normally={t(`rules.seatOrder.${normal.seatOrderMode}`)}
      >
        <Bar
          label={t('rules.seatOrder')}
          value={config.seatOrderMode}
          locked={locked}
          options={(['random', 'lobby'] as const).map((value) => ({
            value,
            text: t(`rules.seatOrder.${value}`),
          }))}
          onChange={(v) => {
            update({ seatOrderMode: v as 'lobby' | 'random' });
          }}
        />
      </Rule>
      <Rule
        id="startingMode"
        changed={changed}
        normally={t(`rules.startingMode.${normal.startingMode}`)}
      >
        <Bar
          label={t('rules.startingMode')}
          note={t(`rules.startingMode.${config.startingMode}.note`)}
          value={config.startingMode}
          locked={locked}
          options={(['standard', 'fixedHand'] as const).map((value) => ({
            value,
            text: t(`rules.startingMode.${value}`),
          }))}
          onChange={(v) => {
            update({ startingMode: v as 'standard' | 'fixedHand' });
          }}
        />
      </Rule>
      {hand === undefined
        ? null
        : RESOURCE_LIST.map((r: Resource) => (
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
    </>
  );
}

function TimeRules({ config, normal, changed, locked, update }: GroupProps) {
  return (
    <>
      <Rule id="turnTimer" changed={changed} normally={onOff(normal.turnTimer)}>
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
      </Rule>
      {config.turnTimer ? (
        <>
          <Rule id="rollSeconds" changed={changed} normally={seconds(normal.rollSeconds)}>
            <Bar
              label={t('rules.rollSeconds')}
              value={String(config.rollSeconds)}
              locked={locked}
              options={times([5, 7, 10, 15], config.rollSeconds)}
              onChange={(v) => {
                update({ rollSeconds: Number(v) });
              }}
            />
          </Rule>
          <Rule id="turnSeconds" changed={changed} normally={seconds(normal.turnSeconds)}>
            <Bar
              label={t('rules.turnSeconds')}
              value={String(config.turnSeconds)}
              locked={locked}
              options={times([30, 60, 90, 120], config.turnSeconds)}
              onChange={(v) => {
                update({ turnSeconds: Number(v) });
              }}
            />
          </Rule>
        </>
      ) : null}
    </>
  );
}

function TradeRules({ config, normal, changed, locked, alone, update }: GroupProps) {
  return (
    <>
      {alone ? null : (
        <Rule id="tradeMode" changed={changed} normally={onOff(normal.tradeMode === 'standard')}>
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
        </Rule>
      )}
      {config.twoPlayer === undefined ? null : (
        <Rule id="bankRate" changed={changed} normally={rate(baseBankRate(normal))}>
          <Bar
            label={t('rules.twoPlayerBankRate')}
            value={String(config.twoPlayer.bankRate)}
            locked={locked}
            options={options([3, 4], rate)}
            onChange={(v) => {
              update({ twoPlayer: { bankRate: Number(v) as 3 | 4 } });
            }}
          />
        </Rule>
      )}
      {/* Only what is allowed: never worse than the bank, nor one resource worse than any. */}
      <Rule id="genericPort" changed={changed} normally={rate(normal.portRates.generic)}>
        <Bar
          label={t('rules.portRate.generic')}
          value={String(config.portRates.generic)}
          locked={locked}
          options={options(range(CONFIG_RANGES.genericPortRate.min, baseBankRate(config)), rate)}
          onChange={(v) => {
            update({ portRates: { generic: Number(v) } });
          }}
        />
      </Rule>
      <Rule id="specificPort" changed={changed} normally={rate(normal.portRates.specific)}>
        <Bar
          label={t('rules.portRate.specific')}
          value={String(config.portRates.specific)}
          locked={locked}
          options={options(
            range(CONFIG_RANGES.specificPortRate.min, config.portRates.generic),
            rate,
          )}
          onChange={(v) => {
            update({ portRates: { specific: Number(v) } });
          }}
        />
      </Rule>
    </>
  );
}

function RobberRules({ config, normal, changed, locked, update }: GroupProps) {
  return (
    <>
      <Rule id="friendlyRobber" changed={changed} normally={onOff(normal.friendlyRobber)}>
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
      </Rule>
      <Rule id="discardLimit" changed={changed} normally={normal.discardLimit}>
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
      </Rule>
      <Rule id="longestRoadMin" changed={changed} normally={normal.longestRoadMin}>
        <Count
          label={t('rules.longestRoadMin')}
          value={config.longestRoadMin}
          {...CONFIG_RANGES.longestRoadMin}
          locked={locked}
          onChange={(n) => {
            update({ longestRoadMin: n });
          }}
        />
      </Rule>
      <Rule id="largestArmyMin" changed={changed} normally={normal.largestArmyMin}>
        <Count
          label={t('rules.largestArmyMin')}
          value={config.largestArmyMin}
          {...CONFIG_RANGES.largestArmyMin}
          locked={locked}
          onChange={(n) => {
            update({ largestArmyMin: n });
          }}
        />
      </Rule>
    </>
  );
}
