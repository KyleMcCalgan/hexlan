import type { DevCardType, GameConfig, OrdinaryTerrain } from '@/engine';
import { BRAND } from '@/brand';
import { t } from '@/i18n';
import {
  CONFIG_RANGES,
  DEFAULT_SUPPLIES,
  STANDARD_HEXES,
  DAILY_POINTS,
  SCENARIOS,
  START_TOKENS,
  ALL_TOKENS,
  baseBankRate,
  maxVictoryTarget,
  presetConfig,
  seasConfig,
} from '@/session';

/**
 * Every number and every name of a button that the rulebook mentions. What the UI may read from the engine comes from
 * there; the few numbers written out here are held to the engine by tests/ui/help.test.ts.
 */
export const STANDARD: GameConfig = presetConfig('standard', 4);
export const TWO: GameConfig = presetConfig('twoPlayer', 2);

export const SEAS: GameConfig = seasConfig('shores', 4);

export const DECK: Record<DevCardType, number> = {
  knight: 14,
  victory_point: 5,
  road_building: 2,
  year_of_plenty: 2,
  monopoly: 2,
};
export const LAND: Record<OrdinaryTerrain, number> = {
  forest: 4,
  pasture: 4,
  fields: 4,
  hills: 3,
  mountains: 3,
  desert: 1,
};
export const POINTS = { settlement: 1, city: 2, award: 2, card: 1 } as const;
/** The bank rate the host can give two players instead of the usual one. */
const LOW_BANK_RATE = 3;

export const FACTS = {
  app: BRAND.name,
  target: STANDARD.victoryTarget,
  targetTwo: TWO.victoryTarget,
  dailyPoints: DAILY_POINTS,
  targetMax: maxVictoryTarget(DEFAULT_SUPPLIES),
  targetTop: CONFIG_RANGES.victoryTarget.max,
  targetSeas: SEAS.victoryTarget,
  islandBonus: SCENARIOS.shores.islandBonus,
  ships: SEAS.seas?.ships ?? 0,
  tokensStart: START_TOKENS,
  tokensAll: ALL_TOKENS,
  tokensDesert: 2,
  tokensCoast: 1,
  tokensKnight: 2,
  safe: STANDARD.discardLimit,
  safeTwo: TWO.discardLimit,
  roadMin: STANDARD.longestRoadMin,
  armyMin: STANDARD.largestArmyMin,
  award: POINTS.award,
  friendly: 2,
  buildingPoints:
    DEFAULT_SUPPLIES.settlements * POINTS.settlement + DEFAULT_SUPPLIES.cities * POINTS.city,
  roads: DEFAULT_SUPPLIES.roads,
  settlements: DEFAULT_SUPPLIES.settlements,
  cities: DEFAULT_SUPPLIES.cities,
  bank: DEFAULT_SUPPLIES.bank,
  deck: DEFAULT_SUPPLIES.deck,
  tiles: STANDARD_HEXES.length,
  harbours: 9,
  portsAny: 4,
  bankRate: baseBankRate(STANDARD),
  bankRateLow: LOW_BANK_RATE,
  portAny: STANDARD.portRates.generic,
  portOne: STANDARD.portRates.specific,
  rollSeconds: STANDARD.rollSeconds,
  turnSeconds: STANDARD.turnSeconds,
  turnSecondsTwo: TWO.turnSeconds,
  bonus: 15,
  codeMinutes: 2,

  uiEnd: t('act.endTurn'),
  uiRules: t('lobby.rules'),
  uiMenuRules: t('menu.rules'),
  uiNumbers: t('rules.boardBalance'),
  uiApart: t('rules.terrainApart'),
  styleTwo: t('rules.preset.twoPlayer'),
  styleBusy: t('rules.preset.busyPorts'),
  uiHost: t('home.hostButton'),
  uiJoin: t('home.joinButton'),
  uiPlay: t('home.play'),
  uiComputer: t('leaderboard.computer'),
  uiAdd: t('lobby.addPlayer'),
  uiReady: t('lobby.ready'),
  uiStart: t('lobby.start'),
  uiInstead: t('text.instead'),
  uiSend: t('text.send'),
  uiAgain: t('pair.tryAgain'),
  uiReconnect: t('pause.reconnect', { name: '...' }),
  uiOnline: t('online.button'),
  uiRejoin: t('rejoin.button'),
  uiUnfinished: t('resume.title'),
  uiResume: t('resume.button'),
  uiUpdate: t('update.available'),
  uiApply: t('update.apply'),
  uiOffline: t('offline.ready'),
} as const;
