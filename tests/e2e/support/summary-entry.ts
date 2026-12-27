// Bundled for the browser by tests/e2e/summary.spec.ts. It shows the summary of any game, so that games of two, three
// and four players can be looked at in one browser.
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { GameStats, GameView, SeatId } from '../../../src/engine';
import type { GameSummary, TurnTimes } from '../../../src/session';
import { PaintScope } from '../../../src/ui/board/SeatPaints';
import type { Paints } from '../../../src/ui/board/seat-paints';
import { SummaryDialog } from '../../../src/ui/game/SummaryDialog';
import { ComputerContext } from '../../../src/ui/opponent/ComputerSign';

export interface ShownGame {
  view: GameView;
  stats: GameStats;
  paints: Paints;
  times: TurnTimes | null;
  /** Whose opponent is the computer: the seat it has. */
  computer: SeatId | null;
}

let root: Root | null = null;

function showSummary({ view, stats, paints, times, computer }: ShownGame): void {
  root?.unmount();
  const stage = document.createElement('div');
  document.body.replaceChildren(stage);
  root = createRoot(stage);
  const draw = () => {
    // The same class as on the game screen.
    const upright = matchMedia('(orientation: portrait) and (max-width: 599px)').matches;
    // The pages read the totals and the times alone.
    const summary = { stats, times, durationMs: 47 * 60_000 } as GameSummary;
    const dialog = createElement(SummaryDialog, { view, summary, onClose: () => undefined });
    root?.render(
      createElement(PaintScope, {
        paints,
        children: createElement(
          ComputerContext,
          { value: computer === null ? null : { seat: computer, level: 'relaxed' } },
          createElement('div', { className: `game sea ${upright ? 'upright' : ''}` }, dialog),
        ),
      }),
    );
  };
  draw();
  window.onresize = draw;
}

Object.assign(window, { showSummary });
