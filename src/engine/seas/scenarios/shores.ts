import type { Scenario } from './types';

/** Scenario 1: everybody begins on the big island and sails to the small ones. */
export const shores: Scenario = {
  victoryTarget: 14,
  start: 'M',
  islandBonus: 2,
  maps: {
    three: {
      rows: ['~~AA', 'BB~~~', '~B~MM~', 'PB~MMM~', '~~MMMM', 'C~MMM', 'C~MM'],
      pools: [
        {
          letters: 'M',
          terrain: { hills: 2, forest: 3, pasture: 4, fields: 3, mountains: 2 },
          tokens: [2, 3, 4, 5, 5, 6, 6, 8, 8, 9, 10, 10, 11, 11],
        },
        {
          letters: 'ABC',
          terrain: { gold: 2, hills: 2, pasture: 1, fields: 1, mountains: 2 },
          tokens: [3, 4, 4, 5, 8, 9, 10, 12],
        },
      ],
      ports: [
        [2, 4, 'E'],
        [2, 3, 'W'],
        [4, 5, 'NE'],
        [4, 2, 'NW'],
        [4, 5, 'SE'],
        [6, 3, 'E'],
        [6, 2, 'W'],
        [6, 2, 'SE'],
      ],
      genericPorts: 3,
      neutrals: [
        [3, 4, 'N'],
        [5, 3, 'S'],
      ],
    },
    four: {
      rows: ['~B~AA', 'BB~~~~', '~B~MMM~', 'PB~MMMM~', '~~MMMMM', 'C~MMMM', 'C~MMM'],
      pools: [
        {
          letters: 'M',
          terrain: { hills: 3, forest: 4, pasture: 4, fields: 4, mountains: 3, desert: 1 },
          tokens: [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
        },
        {
          letters: 'ABC',
          terrain: { gold: 2, hills: 2, forest: 1, pasture: 1, fields: 1, mountains: 2 },
          tokens: [2, 3, 4, 5, 6, 8, 9, 10, 11],
        },
      ],
      ports: [
        [2, 5, 'E'],
        [2, 3, 'NE'],
        [3, 3, 'NW'],
        [4, 6, 'NE'],
        [4, 2, 'SW'],
        [4, 6, 'SE'],
        [6, 4, 'E'],
        [6, 2, 'W'],
        [6, 3, 'SE'],
      ],
      genericPorts: 4,
      neutrals: [],
    },
  },
};
