import type { EdgeId, SeatId } from './ids';
import { roadNetwork } from './scoring';
import type { GameState } from './types';

/**
 * The bound on the work, in steps of the search: it runs on a phone while somebody waits for a tap. With up to 40 roads
 * the search ended well before it on every board tried. With 50 roads of one player on the small standard board about
 * one road in forty reaches it; then the best route so far is given; where that was compared, it was at most two roads short.
 */
const MOST_STEPS = 20_000;

/**
 * The longest route of one player that includes this road, as roads in the order in which they are passed. The rules
 * are those of `longestRoadLength`. The same roads and buildings always give the same route. Empty without a road here.
 */
export function longestRouteThrough(
  state: Pick<GameState, 'board' | 'pieces'>,
  edge: EdgeId,
): EdgeId[] {
  const { roads } = state.pieces;
  const seat: SeatId | undefined = roads[edge];
  if (seat === undefined) return [];
  // Sorted, so that it does not matter in which order they were built or sent.
  const mine = Object.keys(roads)
    .filter((e) => roads[e] === seat)
    .sort();
  const { at, ends } = roadNetwork(state, seat, mine);
  const first = mine.indexOf(edge);
  const [back, front] = ends[first] ?? [0, 0];

  const used = mine.map(() => false);
  used[first] = true;
  /** The roads after the tapped one, and those before it, both seen from there. */
  const after: number[] = [];
  const before: number[] = [];
  let best: number[] = [first];
  let steps = 0;
  const seen = at.map(() => 0);
  let look = 0;

  /**
   * How many more roads there can be at most, with these ends still open. Only roads that can be reached count. And
   * every corner that is left with an odd number of them, but for where the route stops, leaves one of its roads out.
   */
  const room = (open: readonly number[]): number => {
    look += 1;
    let halves = 0;
    let odd = 0;
    const queue: number[] = [];
    const add = (corner: number) => {
      if (seen[corner] === look) return;
      seen[corner] = look;
      queue.push(corner);
    };
    open.forEach(add);
    for (let corner = queue.pop(); corner !== undefined; corner = queue.pop()) {
      let free = 0;
      for (const road of at[corner] ?? []) {
        if (used[road] === true) continue;
        free += 1;
        ends[road]?.forEach(add);
      }
      halves += free;
      // Going on from an open end uses up one of its roads.
      const going = open.filter((end) => end === corner).length;
      if ((free + going) % 2 === 1) odd += 1;
    }
    return halves / 2 - Math.max(0, (odd - open.length) / 2);
  };

  const extend = (corner: number, way: number[]): void => {
    const forwards = way === after;
    const open = forwards ? [corner, back] : [corner];
    const length = 1 + after.length + before.length;
    if (length > best.length) best = [...before].reverse().concat(first, after);
    steps += 1;
    if (steps > MOST_STEPS || length + room(open) <= best.length) return;
    for (const road of at[corner] ?? []) {
      if (used[road] === true) continue;
      const [a, b] = ends[road] ?? [0, 0];
      used[road] = true;
      way.push(road);
      extend(a === corner ? b : a, way);
      way.pop();
      used[road] = false;
    }
    // This way ends here: now the other one, from the other end of the tapped road.
    if (forwards) extend(back, before);
  };
  extend(front, after);
  return best.map((road) => mine[road] ?? edge);
}
