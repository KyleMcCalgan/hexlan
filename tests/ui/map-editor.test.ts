import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MAP_LIMITS, STANDARD_HEXES, centredShape, mapIssues, topology } from '../../src/session';
import {
  beginStroke,
  cancelStroke,
  change,
  endStroke,
  newDoc,
  redo,
  stroke,
  tapPort,
  undo,
  type Doc,
} from '../../src/ui/maps/editor/doc';
import {
  EMPTY,
  addPorts,
  hasRoom,
  hexesOf,
  outerCoasts,
  paint,
  roomFor,
  sameShape,
  shapeOf,
  tightFor,
  togglePort,
  withPorts,
} from '../../src/ui/maps/editor/shape';
import { START_IDS, startShape } from '../../src/ui/maps/editor/starts';
import { tidy, unique, withTag } from '../../src/ui/maps/editor/tags';

const row = (n: number, r = 0) => Array.from({ length: n }, (_, q) => `h${q},${r}`);
const draw = (doc: Doc, ...hexes: string[]) => {
  const [first = '', ...rest] = hexes;
  return endStroke(stroke(beginStroke(doc, first), rest));
};
const hexes = fc
  .tuple(fc.integer({ min: -12, max: 12 }), fc.integer({ min: -12, max: 12 }))
  .map(([q, r]) => `h${q},${r}`);

describe('drawing land', () => {
  it('adds from water and takes away from land, whatever the stroke goes over', () => {
    const drawn = draw(newDoc(EMPTY), 'h0,0', 'h1,0', 'h2,0');
    expect(drawn.shape.tiles).toEqual(['h0,0', 'h1,0', 'h2,0']);
    expect(draw(drawn, 'h1,0', 'h1,1', 'h2,0').shape.tiles).toEqual(['h0,0']);
  });

  it('stops at the most tiles and at the widest map, and says so', () => {
    const wide = draw(newDoc(EMPTY), ...row(20));
    expect(wide.shape.tiles).toHaveLength(MAP_LIMITS.maxSpan);
    expect(wide.stopped).toBe('wide');
    const block = [0, 1, 2, 3, 4, 5].flatMap((r) => row(12, r).map((h) => h));
    const full = paint([], block, true);
    expect(full.tiles).toHaveLength(MAP_LIMITS.maxTiles);
    expect(full.stopped).toBe('full');
  });

  it('never makes a map that is too wide, too big or has harbours that do not fit', async () => {
    const steps = fc.array(fc.tuple(hexes, fc.array(hexes, { maxLength: 12 }), fc.boolean()), {
      maxLength: 12,
    });
    await fc.assert(
      fc.property(steps, (list) => {
        let doc = newDoc(EMPTY);
        for (const [first, rest, ports] of list) {
          doc = draw(doc, first, ...rest);
          if (ports) doc = change(doc, addPorts(doc.shape));
        }
        const issues = mapIssues(doc.shape).filter((i) => i !== 'TOO_FEW_TILES');
        expect(issues).toEqual([]);
        expect(mapIssues(centredShape(doc.shape)).filter((i) => i !== 'TOO_FEW_TILES')).toEqual([]);
      }),
      { numRuns: 60 },
    );
  });

  it('offers exactly the hexes that keep the map narrow enough', () => {
    const tiles = [...row(3), 'h1,4'];
    const room = roomFor(tiles);
    const many = [...tiles, ...row(8, 1), ...row(4, 2)];
    expect(hexesOf(room).every((h) => hasRoom(room, h))).toBe(true);
    for (const h of hexesOf({ top: -16, bottom: 20, left: -40, right: 40 })) {
      const fits = !mapIssues({ tiles: [...many.slice(0, 4), h], ports: [] }).includes('TOO_WIDE');
      expect(hasRoom(room, h), h).toBe(fits);
    }
  });
});

describe('steps', () => {
  const one = draw(newDoc(EMPTY), 'h0,0', 'h1,0');
  it('makes one step of a whole stroke, back and forth', () => {
    const two = draw(one, 'h2,0');
    expect(undo(two).shape).toEqual(one.shape);
    expect(undo(undo(two)).shape).toEqual(EMPTY);
    expect(undo(undo(undo(two))).shape).toEqual(EMPTY);
    expect(redo(redo(undo(undo(two)))).shape).toEqual(two.shape);
    expect(draw(undo(two), 'h5,0').future).toEqual([]);
  });
  it('makes no step when nothing has changed, and none of a stroke that was two fingers', () => {
    expect(change(one, { tiles: ['h1,0', 'h0,0'], ports: [] }).past).toHaveLength(1);
    const cancelled = cancelStroke(stroke(beginStroke(one, 'h4,0'), ['h5,0']));
    expect(cancelled.shape).toEqual(one.shape);
    expect(cancelled.past).toEqual(one.past);
  });
});

describe('fog on single tiles (D-131)', () => {
  const land = draw(newDoc(EMPTY), ...row(6));
  const fog = (doc: Doc, ...over: string[]) => {
    const [first = '', ...rest] = over;
    return endStroke(stroke(beginStroke(doc, first, 'fog'), rest));
  };
  it('is drawn on land only, and cleared by a stroke that begins in fog', () => {
    const misty = fog(land, 'h1,0', 'h2,0', 'h2,1', 'h3,0');
    expect(misty.shape).toEqual({ ...land.shape, fogged: ['h1,0', 'h2,0', 'h3,0'] });
    expect(fog(misty, 'h2,0', 'h3,0', 'h4,0').shape.fogged).toEqual(['h1,0']);
    expect(fog(misty, 'h1,0', 'h2,0', 'h3,0').shape).toEqual(land.shape);
    // A stroke may begin out at sea.
    expect(fog(land, 'h-1,0', 'h0,0').shape.fogged).toEqual(['h0,0']);
  });
  it('is one step to undo, and none when it touched no land', () => {
    const misty = fog(land, 'h1,0', 'h2,0');
    expect(undo(misty).shape).toEqual(land.shape);
    expect(redo(undo(misty)).shape).toEqual(misty.shape);
    expect(fog(land, 'h0,5').past).toEqual(land.past);
    expect(cancelStroke(beginStroke(misty, 'h4,0', 'fog')).shape).toEqual(misty.shape);
  });
  it('goes with its land, and stays when harbours change', () => {
    const misty = fog(land, 'h1,0', 'h2,0');
    expect(draw(misty, 'h2,0').shape.fogged).toEqual(['h1,0']);
    expect(draw(misty, 'h1,0', 'h2,0').shape).not.toHaveProperty('fogged');
    expect(addPorts(misty.shape).fogged).toEqual(['h1,0', 'h2,0']);
  });
  it('is on every tile of a map from before that had it for the whole', () => {
    const map = { id: 'x'.repeat(22), name: 'Old', author: '', tags: [], ...land.shape };
    expect(shapeOf({ ...map, fog: { tiles: true } }).fogged).toEqual(land.shape.tiles);
    expect(shapeOf(map)).toEqual(land.shape);
  });
});

describe('harbours', () => {
  const standard = startShape('standard');
  it('go when their coast goes, and come back when the same stroke gives it back', () => {
    const [port = ''] = standard.ports;
    const tile = topology(standard.tiles).edgeHexes[port]?.[0] ?? '';
    const cut = draw(newDoc(standard), tile);
    expect(cut.shape.ports).not.toContain(port);
    expect(undo(cut).shape).toEqual(standard);
    expect(withPorts(standard.tiles, standard.ports).ports).toEqual(standard.ports);
  });
  it('are toggled by a tap, and a tap too close to another says why nothing happens', () => {
    const coast = topology(STANDARD_HEXES).coastRing;
    const [a = '', b = ''] = coast;
    const doc = tapPort(newDoc({ tiles: [...STANDARD_HEXES], ports: [] }), a);
    expect(doc.shape.ports).toEqual([a]);
    const refused = tapPort(doc, b);
    expect(refused.shape).toBe(doc.shape);
    expect(refused.stopped).toBe('closePorts');
    expect(tapPort(doc, a).shape.ports).toEqual([]);
  });
  it('are added evenly: nine on the standard island, never on a lake, and those there stay', () => {
    const bare = { tiles: [...STANDARD_HEXES], ports: [] };
    const nine = addPorts(bare);
    expect(nine.ports).toHaveLength(9);
    const ring = topology(STANDARD_HEXES).coastRing;
    const at = nine.ports.map((p) => ring.indexOf(p)).sort((x, y) => x - y);
    const gaps = at.map((n, i) => ((at[i + 1] ?? (at[0] ?? 0) + 30) - n + 30) % 30);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(4);
    const own = togglePort(bare, ring[5] ?? '');
    const more = addPorts(own);
    expect(more.ports).toEqual(expect.arrayContaining(own.ports));
    expect(more.ports.length).toBeGreaterThanOrEqual(8);
    expect(addPorts(more).ports).toEqual(more.ports);
    expect(outerCoasts(STANDARD_HEXES.filter((h) => h !== 'h0,0'))).toHaveLength(1);
    expect(addPorts(EMPTY)).toEqual(EMPTY);
  });
});

describe('shapes to start from', () => {
  it.each(START_IDS.filter((id) => id !== 'empty'))('%s can be played as it is', (id) => {
    const shape = startShape(id);
    expect(mapIssues(shape)).toEqual([]);
    expect(shape.ports.length).toBeGreaterThanOrEqual(6);
    expect(sameShape(centredShape(shape), centredShape(centredShape(shape)))).toBe(true);
  });
  it('has the standard island with its nine harbours, a lake and two islands', () => {
    expect(startShape('standard').ports).toHaveLength(9);
    expect(startShape('lake').tiles).toHaveLength(30);
    expect(outerCoasts(startShape('islands').tiles)).toHaveLength(2);
  });
  it('only calls small maps tight', () => {
    expect(tightFor(startShape('standard').tiles)).toBeNull();
    expect(tightFor(STANDARD_HEXES.slice(0, 10))).toEqual({ spots: 17, players: 4 });
  });
});

describe('tags', () => {
  it('are tidy, short, few and there once', () => {
    expect(withTag(['big'], ' Big ')).toEqual(['big']);
    expect(withTag(['big'], ' a\tb ')).toEqual(['big', 'a b']);
    expect(withTag([], 'x'.repeat(30))[0]).toHaveLength(MAP_LIMITS.tagLength);
    const eight = Array.from({ length: 8 }, (_, i) => `t${i}`);
    expect(withTag(eight, 'one more')).toBe(eight);
    expect(unique(['a', 'A', 'b'])).toEqual(['a', 'b']);
    expect(tidy('  ', 40)).toBe('');
  });
});
