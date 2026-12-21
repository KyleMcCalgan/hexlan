import type { GameView } from '@/engine';
import { t } from '@/i18n';
import { parseHex } from './board-geometry';
import { resourceName, seatName } from './format';

/** The board as plain text (accessibility, and a fallback if the picture is hard to read). */
export function BoardList({ view }: { view: GameView }) {
  const rows = new Map<number, string[]>();
  for (const id of Object.keys(view.board.hexes).sort()) {
    const c = parseHex(id);
    const cell = view.board.hexes[id];
    if (c === null || cell === undefined) continue;
    const terrain = t(`terrain.${cell.terrain}`);
    const label =
      id === view.robberHex
        ? t('board.hexRobber', { terrain, token: cell.token ?? '-' })
        : cell.token === null
          ? t('board.hexNoToken', { terrain })
          : t('board.hex', { terrain, token: cell.token });
    rows.set(c.r, [...(rows.get(c.r) ?? []), label]);
  }
  const buildings = Object.values(view.pieces.buildings);
  const roads = Object.values(view.pieces.roads);
  return (
    <div data-testid="board-list" className="flex flex-col gap-1 text-sm">
      <h3 className="font-bold">{t('board.listTitle')}</h3>
      <ul>
        {[...rows.entries()]
          .sort(([a], [b]) => a - b)
          .map(([row, hexes], i) => (
            <li key={row}>{t('board.listRow', { row: i + 1, hexes: hexes.join('; ') })}</li>
          ))}
      </ul>
      <ul>
        {view.seatOrder.map((id) => (
          <li key={id}>
            {t('board.listPieces', {
              name: seatName(view, id),
              settlements: buildings.filter((b) => b.seat === id && b.kind === 'settlement').length,
              cities: buildings.filter((b) => b.seat === id && b.kind === 'city').length,
              roads: roads.filter((s) => s === id).length,
            })}
          </li>
        ))}
      </ul>
      <p>
        {t('board.listHarbours', {
          list: view.board.harbours
            .map((h) =>
              h.kind === 'generic'
                ? t('board.harbour.generic')
                : t('board.harbour.resource', { resource: resourceName(h.kind) }),
            )
            .join(', '),
        })}
      </p>
    </div>
  );
}
