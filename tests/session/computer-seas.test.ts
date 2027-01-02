// A Seas game against the computer through the real host session, started as the app starts it.
import { describe, expect, it } from 'vitest';
import * as realBot from '../../src/bot';
import { openQuestions, type GameState } from '../../src/engine';
import { HostSession, type SessionDeps } from '../../src/session';
import { forcedAction } from '../../src/session/turn-clock';
import type { MemoryLinkHub } from '../../src/transport';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';

const waitedFor = (state: GameState) => {
  const { phase, activeSeat, discardsOwed } = state.turn;
  if (phase === 'DISCARD') return (discardsOwed.s0 ?? 0) > 0;
  if (phase === 'DECIDE') return openQuestions(state).some((q) => q.seat === 's0');
  return activeSeat === 's0';
};

describe('a Seas game against the computer', () => {
  it('is played to the end, and every move of the computer is its own', async () => {
    const clock = new SessionClock();
    let forced = 0;
    const bot: typeof realBot = {
      ...realBot,
      createBot: (level, seat, random) => {
        const inner = realBot.createBot(level, seat, random);
        return {
          notice: (events, view) => {
            inner.notice(events, view);
          },
          decide: (view) => {
            const action = inner.decide(view);
            if (action === null) forced += 1;
            return action;
          },
        };
      },
    };
    // A computer game needs no link.
    const hub = {
      createLink: () => {
        throw new Error('no link');
      },
    } as unknown as MemoryLinkHub;
    const deps: SessionDeps = {
      ...makeDepsFactory(clock)(hub),
      loadBot: () => Promise.resolve(bot),
    };
    const made = await HostSession.createComputerGame(deps, {
      hostName: 'Ana',
      playerId: 'person-000000000000000',
      level: 'relaxed',
      botName: 'computer',
    });
    if (!made.ok) throw new Error(JSON.stringify(made.error));
    const host = made.session;
    expect(
      await host.updateConfig({
        seas: { scenario: 'shores' },
        victoryTarget: 14,
        twoPlayer: { neutralSeats: true, bankRate: 4 },
      }),
    ).toEqual({ ok: true });
    expect(await host.start()).toEqual({ ok: true });

    const stateOf = () => (host as unknown as { engine: GameState }).engine;
    // The person's moves come from the same kind of player.
    const person = realBot.createBot('relaxed', 's0', () => 0.5);
    let mine = 0;
    for (let i = 0; i < 40_000 && stateOf().winner === null; i += 1) {
      const state = stateOf();
      if (!waitedFor(state)) {
        clock.advance(200);
        continue;
      }
      const view = host.game.get();
      if (view === null) throw new Error('no view');
      const action =
        person.decide(realBot.botViewOf(view)) ??
        forcedAction(state, () => 7, 's0')?.action ??
        null;
      if (action === null) throw new Error(`nothing to do in ${state.turn.phase}`);
      expect(await host.act(action)).toMatchObject({ ok: true });
      mine += 1;
    }
    expect(stateOf().winner).not.toBeNull();
    expect(mine).toBeGreaterThan(20);
    expect(forced).toBe(0);
    await host.leave();
  }, 120_000);
});
