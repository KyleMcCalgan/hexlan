import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../../src/persistence';
import type { MemoryLinkHub } from '../../src/transport';
import * as realBot from '../../src/bot';
import { HostSession, createGame, dailyOf, dayBefore, dayOf } from '../../src/session';
import { DAILY_TWISTS, dailyConfig, type DailyTwist } from '../../src/session/daily';
import { computerRules } from '../../src/session/computer';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

const datesFrom = (first: string, count: number) => {
  const at = new Date(`${first}T12:00:00`).getTime();
  return Array.from({ length: count }, (_, i) => dayOf(at, i));
};

describe('the daily island', () => {
  it('never changes for a date once it is released', () => {
    const days = datesFrom('2027-01-01', 8).map((date) => {
      const { level, twist, seed } = dailyOf(date);
      return `${seed} ${level} ${String(twist)}`;
    });
    expect(days).toMatchInlineSnapshot(`
      [
        "daily1-2027-01-01 relaxed null",
        "daily1-2027-01-02 sharp smallHand",
        "daily1-2027-01-03 sharp null",
        "daily1-2027-01-04 relaxed null",
        "daily1-2027-01-05 sharp poorPorts",
        "daily1-2027-01-06 relaxed robberAnywhere",
        "daily1-2027-01-07 relaxed null",
        "daily1-2027-01-08 sharp smallHand",
      ]
    `);
  });

  it('has a valid rule for every twist, each different from the usual rules', () => {
    const usual = dailyConfig(null);
    expect(usual.victoryTarget).toBe(10);
    for (const twist of Object.keys(DAILY_TWISTS) as DailyTwist[]) {
      expect(computerRules(DAILY_TWISTS[twist], usual).ok, twist).toBe(true);
      expect(dailyConfig(twist), twist).not.toEqual(usual);
    }
  });

  it('spreads opponents and twists evenly, in no order through the week', () => {
    const days = datesFrom('2027-01-01', 1600).map(dailyOf);
    const sharp = (list: typeof days) => list.filter((d) => d.level === 'sharp').length;
    expect(sharp(days) / days.length).toBeCloseTo(0.5, 1);
    for (const twist of Object.keys(DAILY_TWISTS))
      expect(days.filter((d) => d.twist === twist).length / days.length, twist).toBeCloseTo(
        1 / 8,
        1,
      );
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const list = days.filter((_, i) => i % 7 === weekday);
      expect(Math.abs(sharp(list) / list.length - 0.5), String(weekday)).toBeLessThan(0.12);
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
    const daily = dailyOf('2027-01-05');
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
    const drawn = createGame(daily.config, daily.seed, [
      { id: 's0', name: 'A', colour: 'c1' },
      { id: 's1', name: 'B', colour: 'c2' },
    ]);
    expect(drawn.board.hexes).toEqual(ana.board?.hexes);
  });
});
