import type { GameConfig } from '@/engine';
import { t } from '@/i18n';
import { baseBankRate } from '@/session';
import type { ArtName } from '../art/Art';
import type { Group } from './compare';
import { readyMade, sameSupplies, suppliesOf } from './supplies';

export const GROUP_ART: Record<Group, ArtName> = {
  board: 'tiles',
  start: 'cards',
  time: 'clock',
  trade: 'trade',
  robber: 'robber',
  supplies: 'sacks',
};

/** What a group is set to, in a few words, so that most people need not open it. */
export function groupNow(group: Group, config: GameConfig, alone = false): string {
  switch (group) {
    case 'board': {
      const { map, layout, balance, fog } = config.board;
      const name =
        map?.name ?? t(layout === 'beginner' ? 'rules.now.beginner' : 'rules.now.random');
      const hides = fog?.tiles === true ? (fog.numbers === true ? 'fogBoth' : 'fog') : 'fogNumbers';
      const board = fog === undefined ? name : t(`rules.now.${hides}`, { board: name });
      return balance === 'standard' ? t('rules.now.equalTouch', { board }) : board;
    }
    case 'start':
      return t(`rules.now.cards.${config.startingMode}`, {
        order: t(`rules.now.order.${config.seatOrderMode}`),
      });
    case 'time':
      return config.turnTimer
        ? t('rules.now.timer', { roll: config.rollSeconds, turn: config.turnSeconds })
        : t('rules.now.timerOff');
    case 'trade': {
      const rates = { any: config.portRates.generic, one: config.portRates.specific };
      // Against the computer there is nobody to trade with, so it is not mentioned.
      if (alone) return t('rules.now.harbours', { ...rates, bank: baseBankRate(config) });
      return config.tradeMode === 'standard'
        ? t('rules.now.trade', { ...rates, bank: baseBankRate(config) })
        : t('rules.now.bankOnly', rates);
    }
    case 'robber':
      return t(config.friendlyRobber ? 'rules.now.friendly' : 'rules.now.safe', {
        n: config.discardLimit,
      });
    case 'supplies': {
      const { map } = config.board;
      if (map?.supplies !== undefined && sameSupplies(suppliesOf(map), config.supplies))
        return t('rules.now.supplies.kept');
      const id = readyMade(config).find((r) => sameSupplies(r.supplies, config.supplies))?.id;
      return t(`rules.now.supplies.${id ?? 'own'}`, { n: map?.tiles.length ?? 0 });
    }
  }
}
