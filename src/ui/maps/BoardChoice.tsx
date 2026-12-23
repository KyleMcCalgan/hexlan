import { useState } from 'react';
import type { GameConfig, GameConfigPatch } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { TileChoice } from '../components/Options';
import { MapPicker } from './MapPicker';
import { MapThumb } from './MapThumb';

/** The board layout in the rules: random, the beginner's board, or a drawn map from the host's collection. */
export function BoardChoice({
  board,
  locked,
  update,
}: {
  board: GameConfig['board'];
  locked: boolean;
  update: (patch: GameConfigPatch) => void;
}) {
  const [picking, setPicking] = useState(false);
  const { map } = board;
  const picture =
    map === undefined ? null : (
      <>
        <MapThumb shape={map} className="thumb-row" />
        <span className="map-name min-w-0 grow" data-testid="chosen-map">
          {map.name}
        </span>
      </>
    );
  return (
    <div className="flex flex-col gap-2">
      <TileChoice
        label={t('rules.boardLayout')}
        value={board.layout}
        locked={locked}
        tiles={[
          { value: 'random', text: t('rules.boardLayout.random') },
          { value: 'beginner', text: t('rules.boardLayout.beginner') },
          { value: 'custom', text: t(locked ? 'maps.drawn' : 'rules.boardLayout.custom') },
        ]}
        onChange={(v) => {
          if (v === 'custom') setPicking(true);
          else update({ board: { layout: v as 'random' | 'beginner' } });
        }}
      />
      {picture === null ? null : locked ? (
        <div className="card-row map-row">{picture}</div>
      ) : (
        <button
          type="button"
          className="card-row map-row"
          aria-haspopup="dialog"
          onClick={() => {
            setPicking(true);
          }}
        >
          {picture}
          <span className="sr-only">{t('maps.change')}</span>
          <Art name="chevron" size={18} />
        </button>
      )}
      {picking ? (
        <MapPicker
          chosen={map?.id}
          onPick={(picked) => {
            setPicking(false);
            update({ board: { map: picked } });
          }}
          onClose={() => {
            setPicking(false);
          }}
        />
      ) : null}
    </div>
  );
}
