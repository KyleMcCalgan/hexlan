import {
  answersTo,
  getLegalActions,
  openQuestions,
  type Action,
  type GameEvent,
  type GameState,
  type Question,
  type Resource,
  type SeatId,
} from '../engine';

/**
 * The turn timer (D-077). It lives in the host's session: the engine knows no time. The host decides when time is up
 * and then plays ordinary actions for the player, so nothing can happen that the player could not have done.
 */
export interface HostClock {
  /** What the time is for. It runs on while this stays the same. */
  key: string;
  totalMs: number;
  endsAt: number;
  /** What was left of the time that a question has interrupted: it goes on after the answer. */
  rest?: { key: string; leftMs: number };
}

/** What a player gets back for each piece built, never more than the full time. */
export const BUILD_BONUS_MS = 15_000;
/** After a pause nobody should lose their turn before they have looked at the screen. */
export const RESUME_MIN_MS = 5_000;
/** The longest time for one question in between (ADR-016). Everybody waits for it. */
export const QUESTION_MS = 30_000;

/** One time for each step of questions, however many answer. */
function questionKey({ turn }: GameState): string {
  const step = turn.flow?.[0];
  return `ask-${turn.turnNumber}-${step?.do === 'ask' ? step.since : 0}-${turn.flow?.length ?? 0}`;
}

/** An answer the rules allow, by chance. */
function randomAnswer(state: GameState, question: Question, random: () => number): Action | null {
  const shuffled = (cards: Resource[]): Resource[] => {
    const left = [...cards];
    return cards.flatMap(() => left.splice(random() % left.length, 1));
  };
  const answers = answersTo(state, question, shuffled);
  return answers[random() % answers.length] ?? null;
}

function windowOf(state: GameState): { key: string; totalMs: number } | null {
  const { turnTimer, rollSeconds, turnSeconds } = state.config;
  const { phase, turnNumber, setupStep, resumePhase, firstRoll } = state.turn;
  if (!turnTimer || phase === 'GAME_OVER') return null;
  const totalMs = turnSeconds * 1000;
  switch (phase) {
    case 'DECIDE':
      return { key: questionKey(state), totalMs: Math.min(QUESTION_MS, totalMs) };
    case 'SETUP':
      return { key: `setup-${setupStep?.round ?? 0}-${setupStep?.index ?? 0}`, totalMs };
    case 'PRE_ROLL':
      // The second roll of the published rules for two has a time of its own.
      return {
        key: `roll-${turnNumber}${firstRoll === undefined ? '' : '-2'}`,
        totalMs: rollSeconds * 1000,
      };
    case 'DISCARD':
      return { key: `discard-${turnNumber}`, totalMs };
    case 'ROBBER_MOVE':
    case 'ROBBER_STEAL':
    case 'MAIN':
      // The robber after a 7 is part of the turn. After a Knight before the roll, the roll still follows.
      return { key: `${resumePhase === 'PRE_ROLL' ? 'knight' : 'turn'}-${turnNumber}`, totalMs };
  }
}

/** The clock after something happened. The same object when nothing about the time has changed. */
export function clockAfter(
  previous: HostClock | null,
  state: GameState,
  events: readonly GameEvent[],
  now: number,
): HostClock | null {
  const next = windowOf(state);
  if (next === null) return null;
  if (previous?.key !== next.key) {
    const left = (of: HostClock) => ({ key: of.key, leftMs: Math.max(0, of.endsAt - now) });
    if (state.turn.phase === 'DECIDE') {
      const rest = previous?.rest ?? (previous === null ? undefined : left(previous));
      return { ...next, endsAt: now + next.totalMs, ...(rest === undefined ? {} : { rest }) };
    }
    const rest = previous?.rest;
    const own = rest?.key === next.key ? Math.max(RESUME_MIN_MS, rest.leftMs) : next.totalMs;
    return { ...next, endsAt: now + Math.min(next.totalMs, own) };
  }
  const built = events.filter((e) => e.type === 'BUILT' || e.type === 'SETUP_PLACED').length;
  if (built === 0) return previous;
  const left = Math.max(0, previous.endsAt - now) + built * BUILD_BONUS_MS;
  return { ...previous, endsAt: now + Math.min(previous.totalMs, left) };
}

/**
 * One thing to do for a player whose time is up; null when there is nothing. Where a choice is needed it is random.
 * `random` gives 32 random bits. With `only` nothing is chosen for anybody else where several have to act at once.
 */
export function forcedAction(
  state: GameState,
  random: () => number,
  only?: SeatId,
): { seat: SeatId; action: Action } | null {
  const pick = <T>(list: readonly T[]): T | undefined => list[random() % list.length];
  const { phase, activeSeat, discardsOwed, freeRoadsLeft, setupStep } = state.turn;
  if (phase === 'DISCARD') {
    const seat = state.seatOrder.find(
      (id) => (discardsOwed[id] ?? 0) > 0 && (only === undefined || id === only),
    );
    const hand = seat === undefined ? undefined : state.seats[seat]?.hand;
    if (seat === undefined || hand === undefined) return null;
    const left = Object.entries(hand).flatMap(([r, n]) => Array<Resource>(n).fill(r as Resource));
    const cards: Partial<Record<Resource, number>> = {};
    for (let owed = discardsOwed[seat] ?? 0; owed > 0 && left.length > 0; owed -= 1) {
      const [card] = left.splice(random() % left.length, 1);
      if (card !== undefined) cards[card] = (cards[card] ?? 0) + 1;
    }
    return { seat, action: { type: 'DISCARD', cards } };
  }
  const question = openQuestions(state).find((q) => only === undefined || q.seat === only);
  if (question !== undefined) {
    const action = randomAnswer(state, question, random);
    return action === null ? null : { seat: question.seat, action };
  }
  if (phase === 'DECIDE') return null;
  const by = (action: Action | null) => (action === null ? null : { seat: activeSeat, action });
  if (phase === 'PRE_ROLL') return by({ type: 'ROLL_DICE' });
  if (phase === 'MAIN' && freeRoadsLeft === 0) return by({ type: 'END_TURN' });
  if (phase === 'GAME_OVER') return null;
  const legal = getLegalActions(state, activeSeat);
  if (phase === 'ROBBER_MOVE') {
    const hex = pick(legal.robberHexes);
    return by(hex === undefined ? null : { type: 'MOVE_ROBBER', hex });
  }
  if (phase === 'ROBBER_STEAL') {
    const seat = pick(legal.stealTargets);
    return by(seat === undefined ? null : { type: 'STEAL_FROM', seat });
  }
  if (phase === 'SETUP' && setupStep?.expecting === 'settlement') {
    const vertex = pick(legal.settlementVertices);
    return by(vertex === undefined ? null : { type: 'SETUP_PLACE_SETTLEMENT', vertex });
  }
  // A ship only where there is no place for a road, or the opening would send players out to sea by chance.
  const edge = pick(legal.roadEdges);
  if (edge !== undefined)
    return by({ type: phase === 'SETUP' ? 'SETUP_PLACE_ROAD' : 'BUILD_ROAD', edge });
  const ship = pick(legal.shipEdges);
  if (ship === undefined) return null;
  return by({ type: phase === 'SETUP' ? 'SETUP_PLACE_SHIP' : 'BUILD_SHIP', edge: ship });
}
