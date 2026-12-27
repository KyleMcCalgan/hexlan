/** The texts of the emotes (D-117). Loaded together with them, so they are not in the start bundle. */
export const emotesEn = {
  cloud: 'Just My Luck',
  chest: 'Finders Keepers',
  goat: 'No Deal',
  kettle: 'Any Day Now',
  crab: 'Bravo',
  coconut: 'You What?!',
  tortoise: 'Sorry!',
  title: 'Emotes',
  badges: 'Badges',
  back: 'Back to the emotes',
  yours: 'Your badges',
  of: '{n} of {all}',
  none: 'No badges yet. Finish a game to earn your first.',
  you: 'You',
} as const;
export type EmoteKey = keyof typeof emotesEn;
