import type { BadgeId } from '@/badges';
import { A_SECRET, type SeenId } from '../hidden';
import { cityPlanner, islandMaker, longWayHome, mineNow } from './scenes-building';
import { theSecret, whenSheepFly } from './scenes-flight';
import { againstTheOdds, diceOweMe, harvestFestival, luckySeven } from './scenes-luck';
import { atEaseGeneral, lightFingers, robbersFavourite, shouldHaveSpentIt } from './scenes-robber';
import { hotspotHero, nobodysIsland, oldRivals, outsmarted, quickHands } from './scenes-table';
import { fourSheep, letsMakeADeal, noTakers } from './scenes-trading';
import {
  backFromTheDead,
  homeBeforeSupper,
  kingOfTheHill,
  landslide,
  onARoll,
  oneTurnAway,
  photoFinish,
  upMySleeve,
} from './scenes-winning';
import type { DrawScene } from './types';

export const SCENES: Readonly<Record<BadgeId, DrawScene>> = {
  'lucky-seven': luckySeven,
  'dice-owe-me': diceOweMe,
  'against-the-odds': againstTheOdds,
  'harvest-festival': harvestFestival,
  'light-fingers': lightFingers,
  'robbers-favourite': robbersFavourite,
  'should-have-spent-it': shouldHaveSpentIt,
  'at-ease-general': atEaseGeneral,
  'four-sheep': fourSheep,
  'lets-make-a-deal': letsMakeADeal,
  'no-takers': noTakers,
  'long-way-home': longWayHome,
  'city-planner': cityPlanner,
  'mine-now': mineNow,
  'island-maker': islandMaker,
  'king-of-the-hill': kingOfTheHill,
  'on-a-roll': onARoll,
  'up-my-sleeve': upMySleeve,
  'back-from-the-dead': backFromTheDead,
  'home-before-supper': homeBeforeSupper,
  landslide,
  'photo-finish': photoFinish,
  'one-turn-away': oneTurnAway,
  'hotspot-hero': hotspotHero,
  'quick-hands': quickHands,
  'old-rivals': oldRivals,
  outsmarted,
  'nobodys-island': nobodysIsland,
  'when-sheep-fly': whenSheepFly,
};

export const sceneOf = (id: SeenId): DrawScene => (id === A_SECRET ? theSecret : SCENES[id]);

/** Whether there is a picture for an id that came from another phone, perhaps with a newer version. */
export const hasArt = (id: string): id is BadgeId => Object.hasOwn(SCENES, id);
