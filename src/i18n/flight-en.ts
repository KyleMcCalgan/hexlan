/** The hidden game (D-123). Loaded with it and not at the start, so it has a catalogue of its own. */
export const flightEn = {
  title: 'When Sheep Fly',
  who: 'Who flies?',
  sheep: 'The sheep',
  gull: 'The gull',
  robber: 'The Robber',
  start: 'Tap to fly',
  best: 'Best {score}',
  goOn: 'Tap to go on',
  turnBack: 'Turn the phone back to go on',
  splash: 'Splash!',
  score: 'Score',
  bestScore: 'Best',
  newBest: 'New best',
  more: '{count} more for {grade}',
  top: 'Starlight. There is nothing above this.',
  again: 'Again',
  home: 'Home',
  opening: 'Taking off...',
  failed: 'No flying today: this phone could not draw the picture.',
} as const;
export type FlightKey = keyof typeof flightEn;
