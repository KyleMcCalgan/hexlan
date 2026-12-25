// Every number the relaxed opponent goes by. Tuned by simulation.
export const RELAXED_WEIGHTS = {
  /** It takes one of this many of the best places in the opening. */
  openChoices: 3,
  /** Far too many of one card: from this many on it trades with the bank. */
  farTooMany: 6,
  /** What one road of the way takes off the worth of a place. */
  roadPrice: 4,
  /** What it takes off a place the other player can reach as soon: it does not race. */
  contested: 6,
  /** With this many knights in hand it plays one although the robber leaves it alone. */
  knightsHeld: 2,
  /** The card that takes all of a resource is kept until the other player holds this many cards. */
  monopolyHand: 7,
  /** It goes for the last points from this many on, out of `finishOf` to win. */
  finishFrom: 11,
  finishOf: 15,
};

export type RelaxedWeights = typeof RELAXED_WEIGHTS;
