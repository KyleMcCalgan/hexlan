import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../../src/persistence';
import type { MemoryLinkHub } from '../../src/transport';
import * as realBot from '../../src/bot';
import {
  buildingSpots,
  centredShape,
  gameMapSchema,
  mapIssues,
  parseGameConfig,
} from '../../src/engine';
import { HostSession, dayBefore, dayOf } from '../../src/session';
import {
  DAILY_TWISTS,
  FOG_FROM,
  dailyBoard,
  dailySeen,
  dailyConfig,
  dailyOf,
  fastWin,
  planOf,
  rollsFor,
  type DailyTwist,
} from '../../src/session/daily';
import { DAILY_SHAPES, dailyMap } from '../../src/session/daily-maps';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

const datesFrom = (first: string, count: number) => {
  const at = new Date(`${first}T12:00:00`).getTime();
  return Array.from({ length: count }, (_, i) => dayOf(at, i));
};

const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 12);

describe('the daily island', () => {
  it('never changes for a date once it is released', () => {
    const line = (date: string) => {
      const { level, twist, shape, seed } = dailyOf(date);
      return `${seed} ${level} ${String(shape)} ${String(twist)}`;
    };
    // The one day before there were shapes.
    expect(line('2026-12-31')).toMatchInlineSnapshot(`"daily1-2026-12-31 relaxed null null"`);
    expect(datesFrom('2027-01-01', 26).map(line)).toMatchInlineSnapshot(`
      [
        "daily2-2027-01-01 sharp star null",
        "daily2-2027-01-02 relaxed hourglass robberAnywhere",
        "daily2-2027-01-03 relaxed bay headStart",
        "daily2-2027-01-04 relaxed twins robberAnywhere",
        "daily2-2027-01-05-89 sharp null richPoor",
        "daily2-2027-01-06-0 sharp long richPoor",
        "daily2-2027-01-07 relaxed lakes null",
        "daily2-2027-01-08 sharp null poorPorts",
        "daily2-2027-01-09 sharp ridge busyPorts",
        "daily2-2027-01-10 sharp ring null",
        "daily2-2027-01-11 relaxed triangle busyPorts",
        "daily2-2027-01-12 sharp tiny null",
        "daily2-2027-01-13 sharp twins robberAnywhere",
        "daily2-2027-01-14 relaxed ring deepFog",
        "daily2-2027-01-15 sharp ridge deepFog",
        "daily2-2027-01-16 sharp long smallHand",
        "daily2-2027-01-17 relaxed lakes fog",
        "daily2-2027-01-18 sharp null poorPorts",
        "daily2-2027-01-19 relaxed hourglass smallHand",
        "daily2-2027-01-20 relaxed triangle busyPorts",
        "daily2-2027-01-21 sharp bay poorPorts",
        "daily2-2027-01-22 relaxed big null",
        "daily2-2027-01-23 relaxed null busyPorts",
        "daily2-2027-01-24 relaxed star fog",
        "daily2-2027-01-25-77 relaxed null richPoor",
        "daily2-2027-01-26 relaxed hourglass null",
      ]
    `);
    // The land and harbours of every shape, too.
    expect(DAILY_SHAPES.map((s) => `${s} ${hash(JSON.stringify(dailyMap(s)))}`))
      .toMatchInlineSnapshot(`
      [
        "ring e9c7d31a1497",
        "long c42ddcbb4ed6",
        "bay 4bedf8c52b8e",
        "hourglass 67c7e9155c87",
        "twins 0683f6b65256",
        "star a855622bda33",
        "triangle 4e667a8ad0cf",
        "lakes e00809a001b5",
        "ridge 59d3126f1eb0",
        "tiny 5dc18fcc97b7",
        "big f52e27a33cd2",
      ]
    `);
  });

  it('has valid rules for every twist on every shape', () => {
    const usual = dailyConfig(null, null);
    expect(usual.victoryTarget).toBe(10);
    for (const shape of [null, ...DAILY_SHAPES]) {
      const plain = dailyConfig(null, shape);
      if (shape !== null) {
        const map = dailyMap(shape);
        expect(mapIssues(map), shape).toEqual([]);
        expect(gameMapSchema.safeParse(map).success, shape).toBe(true);
        // In the middle already, as every other phone has it.
        expect(centredShape(map), shape).toEqual({ tiles: map.tiles, ports: map.ports });
        expect(plain.board.map, shape).toEqual(map);
        expect(map.tiles.length).toBeLessThanOrEqual(shape === 'big' ? 37 : 22);
        expect(buildingSpots(map.tiles), shape).toBeGreaterThanOrEqual(10);
      }
      for (const twist of Object.keys(DAILY_TWISTS) as DailyTwist[]) {
        const config = dailyConfig(twist, shape);
        expect(parseGameConfig(config).ok, twist).toBe(true);
        if (twist === 'richPoor') expect(config).toEqual(plain);
        else expect(config, twist).not.toEqual(plain);
        expect(fastWin({ twist, shape })).toBeGreaterThan(10);
      }
    }
  });

  it('deals every shape once in twelve days, and a tiny or a big one in each deck', () => {
    for (let deck = 0; deck < 20; deck += 1) {
      const start = dayOf(new Date('2027-01-01T12:00:00').getTime(), deck * 12);
      const shapes = datesFrom(start, 12).map((d) => planOf(d).shape);
      expect(shapes.filter((s) => s === null)).toHaveLength(2);
      expect(new Set(shapes).size).toBe(11);
      expect(shapes).toContain(deck % 2 === 0 ? 'tiny' : 'big');
      expect(shapes).not.toContain(deck % 2 === 0 ? 'big' : 'tiny');
    }
  });

  it('spreads opponents and twists evenly, in no order through the week', () => {
    const days = datesFrom('2027-01-01', 1600).map(planOf);
    const sharp = (list: typeof days) => list.filter((d) => d.level === 'sharp').length;
    const share = (twist: string) => days.filter((d) => d.twist === twist).length / days.length;
    expect(sharp(days) / days.length).toBeCloseTo(0.5, 1);
    for (const twist of Object.keys(DAILY_TWISTS))
      expect(Math.abs(share(twist) - (twist === 'richPoor' ? 0.15 : 0.075)), twist).toBeLessThan(
        0.03,
      );
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const list = days.filter((_, i) => i % 7 === weekday);
      expect(Math.abs(sharp(list) / list.length - 0.5), String(weekday)).toBeLessThan(0.12);
    }
  });

  it('lies in fog on some days with the usual rules, from a day nobody had played when it came', () => {
    const before = datesFrom('2026-12-20', 16).map(planOf);
    expect(before.at(-1)?.date).toBe(dayBefore(FOG_FROM));
    expect(before.filter((d) => d.twist === 'fog' || d.twist === 'deepFog')).toEqual([]);
    const misty = datesFrom(FOG_FROM, 1600)
      .map(planOf)
      .filter((d) => d.twist === 'fog' || d.twist === 'deepFog');
    expect(misty.length / 1600).toBeGreaterThan(0.1);
    expect(misty.length / 1600).toBeLessThan(0.2);
    for (const { shape } of misty) expect(['tiny', 'big']).not.toContain(shape);
    for (const date of [misty[0]?.date, misty.find((d) => d.twist === 'deepFog')?.date]) {
      const { config, seed, twist } = dailyOf(date ?? '');
      expect(config.board.fog).toEqual(
        twist === 'fog' ? { tiles: true } : { tiles: true, numbers: true },
      );
      // The picture before the game gives nothing away.
      const open = Object.values(dailySeen(config, seed).hexes).filter(
        (h) => h.terrain !== 'unknown',
      );
      expect(open).toEqual([{ terrain: 'desert', token: null }]);
    }
  });

  it('has much of one resource and little of another on a day that says so', () => {
    const days = datesFrom('2027-01-01', 150).filter((d) => planOf(d).twist === 'richPoor');
    expect(days.length).toBeGreaterThan(8);
    for (const date of days) {
      const { config, seed, much, little } = dailyOf(date);
      if (much === null || little === null) throw new Error('nothing named');
      const board = dailyBoard(config, seed);
      expect(much).not.toBe(little);
      expect(rollsFor(board, much), date).toBeGreaterThanOrEqual(1.5 * rollsFor(board, little));
      expect(rollsFor(board, little), date).toBeGreaterThan(0);
    }
  });

  it('counts days by the calendar, over months, years and changes of the clock', () => {
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
    expect(dayBefore('2028-03-01')).toBe('2028-02-29');
    expect(new Set(datesFrom('2027-01-01', 400)).size).toBe(400);
    expect(dayOf(new Date(2027, 2, 28, 0, 5).getTime(), -1)).toBe('2027-03-27');
    expect(dayOf(new Date(2027, 9, 31, 23, 55).getTime(), 1)).toBe('2027-11-01');
  });

  it('gives everybody the same island, and the same order at the table', async () => {
    const daily = dailyOf(
      datesFrom('2027-01-01', 60).find((d) => planOf(d).twist === 'richPoor') ?? '',
    );
    const begin = async (name: string) => {
      const deps = {
        ...makeDepsFactory(new SessionClock())({} as unknown as MemoryLinkHub),
        loadBot: () => Promise.resolve(realBot),
      };
      const storage = memoryStorage(parsers);
      const made = await HostSession.createComputerGame(deps, {
        hostName: name,
        playerId: `person-${name}`.padEnd(22, '0'),
        level: daily.level,
        botName: 'Computer',
        config: daily.config,
        seed: daily.seed,
        saves: () => storage.saves,
      });
      if (!made.ok) throw new Error('no game');
      expect(made.session.playedGame()).toBeNull();
      expect(await made.session.start()).toEqual({ ok: true });
      const game = made.session.game.get();
      const id = made.session.playedGame();
      void made.session.leave();
      return { board: game?.board, order: game?.seatOrder, id };
    };
    const ana = await begin('ana');
    const ben = await begin('ben');
    expect(ana.board).toBeDefined();
    expect(ana.order).toBeDefined();
    expect(ben.board).toEqual(ana.board);
    expect(ben.order).toEqual(ana.order);
    expect(ben.id).not.toBe(ana.id);
    // And it is the one in the picture.
    const drawn = dailyBoard(daily.config, daily.seed);
    expect(drawn.hexes).toEqual(ana.board?.hexes);
  });
});
