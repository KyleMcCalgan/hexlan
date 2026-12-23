import { useState } from 'react';
import type { GameConfig, GameConfigPatch } from '@/engine';
import { t } from '@/i18n';
import { STANDARD_HEXES } from '@/session';
import { Art } from '../art';
import { MapPicker } from './MapPicker';
import { MapThumb } from './MapThumb';

type Board = GameConfig['board'];
const STANDARD = { tiles: [...STANDARD_HEXES], ports: [] };

/** The map of the next game, for everybody in the lobby. The host changes it with a tap. */
export function LobbyMap({
  board,
  onChange,
}: {
  board: Board;
  /** Null for everybody but the host. */
  onChange: ((patch: NonNullable<GameConfigPatch['board']>) => void) | null;
}) {
  const [picking, setPicking] = useState(false);
  const { map } = board;
  const content = (
    <>
      <span className="flex min-w-0 grow flex-col">
        <span className="text-lg font-extrabold">{t('lobby.map')}</span>
        <span className="text-sm text-ink-700 [overflow-wrap:anywhere]" data-testid="lobby-map">
          {map?.name ?? t(board.layout === 'beginner' ? 'lobby.map.beginner' : 'lobby.map.random')}
        </span>
      </span>
      <MapThumb shape={map ?? STANDARD} className="thumb-row" />
    </>
  );
  if (onChange === null) return <div className="card-row seat">{content}</div>;
  return (
    <>
      <button
        type="button"
        className="card-row seat"
        aria-haspopup="dialog"
        onClick={() => {
          setPicking(true);
        }}
      >
        {content}
        <Art name="chevron" size={18} />
      </button>
      {picking ? (
        <MapPicker
          chosen={map?.id}
          onPick={(picked) => {
            setPicking(false);
            onChange({ map: picked });
          }}
          onRandom={() => {
            setPicking(false);
            onChange({ layout: 'random' });
          }}
          onClose={() => {
            setPicking(false);
          }}
        />
      ) : null}
    </>
  );
}
