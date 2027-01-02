import type { GameHints, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { COSTS } from '@/session';
import { Art } from '../art';
import { bundleText, RESOURCE_LIST, seatName } from '../game/format';
import { SeatLabel } from '../game/SeatLabel';
import type { AnyTarget } from '../game/targets';
import { choicesAt } from './model';
import { s } from './text';

type Choice = 'road' | 'ship' | SeatId;

/** Instead of the tick: one button for each of the pieces or colours that fit here. Each places it at once. */
export function Choices({
  view,
  hints,
  spot,
  paying,
  onPick,
}: {
  view: GameView;
  hints: GameHints;
  spot: AnyTarget;
  paying: boolean;
  onPick: (choice: Choice) => void;
}) {
  return choicesAt(hints, spot).map((id: Choice) =>
    id === 'road' || id === 'ship' ? (
      <button
        key={id}
        type="button"
        className="btn btn-confirm choice"
        aria-label={`${s(id)}${paying ? `: ${bundleText(COSTS[id])}` : ''}`}
        data-testid={`choose-${id}`}
        onClick={() => {
          onPick(id);
        }}
      >
        <Art name={id} size={30} />
        <span>
          {s(id)}
          {paying ? (
            <span className="choice-cost">
              {RESOURCE_LIST.filter((r) => r in COSTS[id]).map((r) => (
                <Art key={r} name={r} size={16} />
              ))}
            </span>
          ) : null}
        </span>
      </button>
    ) : (
      <button
        key={id}
        type="button"
        className="btn choice choice-owner"
        aria-label={seatName(view, id)}
        data-testid={`choose-${id}`}
        onClick={() => {
          onPick(id);
        }}
      >
        <SeatLabel view={view} seat={id} size={22} />
      </button>
    ),
  );
}

/** On the board's side or above the thumb: a ship is in the hand, or the pirate can sail off the map. */
export function SeasPrompt({
  carried,
  pirate,
  onDrop,
  onPirate,
}: {
  carried: boolean;
  /** The pirate can go to the edge of the map: asked for, or to be asked. */
  pirate: 'offer' | 'sure' | null;
  onDrop: () => void;
  onPirate: (step: 'sure' | 'yes' | 'no') => void;
}) {
  if (carried)
    return (
      <div className="seas-prompt" data-board-avoid="" data-testid="carrying">
        <p className="bubble up-hint">{s('carry')}</p>
        <button
          type="button"
          className="btn btn-danger"
          aria-label={s('carry.back')}
          onClick={onDrop}
        >
          <Art name="cross" size={22} />
        </button>
      </div>
    );
  if (pirate === null) return null;
  return (
    <div className="seas-prompt" data-board-avoid="">
      {pirate === 'sure' ? (
        <>
          <p className="bubble up-hint">{s('pirate.off.sure')}</p>
          <button
            type="button"
            className="btn btn-confirm"
            aria-label={s('pirate.off.yes')}
            onClick={() => {
              onPirate('yes');
            }}
          >
            <Art name="check" size={24} />
          </button>
          <button
            type="button"
            className="btn btn-danger"
            aria-label={t('place.cancel')}
            onClick={() => {
              onPirate('no');
            }}
          >
            <Art name="cross" size={22} />
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className="btn pirate-off"
            data-testid="pirate-off"
            onClick={() => {
              onPirate('sure');
            }}
          >
            <Art name="pirate" size={26} />
            {s('pirate.off')}
          </button>
        </>
      )}
    </div>
  );
}
