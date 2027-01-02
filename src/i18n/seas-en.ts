/** The texts of the Seas rules. Loaded together with their screens, so they are not in the start bundle. */
export const seasEn = {
  game: 'Which game?',
  classic: 'Classic',
  'classic.about': 'One island',
  seas: 'Seas',
  'seas.about': 'Sail to new land',
  pick: 'Where to?',
  shores: 'First Voyage',
  'shores.about':
    'Start on the big island, then sail out. Your first settlement on each small one: {n} extra points.',
  target: '{n} points to win',
  players: '{n} players',
  simple: 'Simple',
  'simple.about': 'Plays simply, and it can sail.',
} as const;
export type SeasKey = keyof typeof seasEn;
