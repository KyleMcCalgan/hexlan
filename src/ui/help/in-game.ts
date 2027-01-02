import type { GameConfig } from '@/engine';
import { baseBankRate, isDuel } from '@/session';
import type { ChapterId } from './chapters';
import { h } from './text';

/**
 * What the rules of a chapter are in the game that is being played. The rulebook explains the usual numbers, and the
 * host may have changed them.
 */
export function inYourGame(chapter: ChapterId, config: GameConfig): string[] {
  const { supplies, portRates } = config;
  const target = h('now.target', { n: config.victoryTarget });
  const safe = h('now.safe', { n: config.discardLimit });
  const road = h('now.roadMin', { n: config.longestRoadMin });
  const army = h('now.armyMin', { n: config.largestArmyMin });
  const { seas } = config;
  const pieces = [
    h('now.pieces', supplies),
    ...(seas === undefined ? [] : [h('now.ships', { n: seas.ships })]),
  ];
  const seasTwo = h('now.seasTwo', { seasTwo: h('seasTwo.title') });
  const deck = h('now.deck', { n: supplies.deck });
  const bank = h('now.bank', { n: supplies.bank });
  const timer = config.turnTimer
    ? h('now.timer', { roll: config.rollSeconds, turn: config.turnSeconds })
    : h('now.timerOff');
  const rates = h('now.rates', {
    any: portRates.generic,
    one: portRates.specific,
    bank: baseBankRate(config),
  });
  const trade = config.tradeMode === 'bankOnly' ? [rates, h('now.bankOnly')] : [rates];
  const robber = h(config.friendlyRobber ? 'now.friendlyOn' : 'now.friendlyOff');
  switch (chapter) {
    case 'quick':
      return [target, safe];
    case 'goal':
      return [target, ...pieces, bank, deck];
    case 'setup':
      return [h(config.startingMode === 'fixedHand' ? 'now.fixed' : 'now.standard')];
    case 'turn':
      return [timer];
    case 'production':
      return [bank];
    case 'building':
      return pieces;
    case 'road':
      return [road];
    case 'trade':
      return trade;
    case 'robber':
      return [safe, robber];
    case 'cards':
      return [deck];
    case 'army':
      return [army];
    case 'winning':
      return [target];
    case 'seas':
      return [seas === undefined ? h('now.seasOff') : target];
    case 'ships':
      return seas === undefined ? [h('now.seasOff')] : [h('now.ships', { n: seas.ships }), road];
    case 'pirate':
      return seas === undefined ? [h('now.seasOff')] : [safe, robber];
    case 'seasTwo':
      return isDuel({ config }) ? [target, safe] : [];
    case 'two':
      if (isDuel({ config })) return [seasTwo];
      return config.playerCount === 2 ? [target, safe, timer, ...trade] : [];
    case 'options':
      return [target, safe, timer, ...trade, road, army, robber];
    default:
      return [];
  }
}
