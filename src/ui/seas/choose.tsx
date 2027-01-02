import { useEffect, useId, useState } from 'react';
import type { ScenarioId } from '@/engine';
import { SCENARIOS, SCENARIO_IDS, STANDARD_HEXES } from '@/session';
import { Art } from '../art';
import { Dialog } from '../components/Dialog';
import { MapThumb } from '../maps/MapThumb';
import { Portrait } from '../opponent/Portrait';
import '../theme/seas.css';
import { ScenarioThumb } from './ScenarioThumb';
import { s } from './text';
import { loadSeas } from './use-kit';

// Choosing between the ordinary game and Seas, and then a scenario: in the Play window and in the lobby.

const STANDARD = { tiles: [...STANDARD_HEXES], ports: [] };
const ALL: readonly ScenarioId[] = SCENARIO_IDS;
const FIRST: ScenarioId = SCENARIO_IDS[0];

/** The two games side by side, one of them chosen. */
export function GameChoice({
  value,
  players,
  onChange,
}: {
  /** The scenario of Seas, or null for the ordinary game. */
  value: ScenarioId | null;
  players: number;
  onChange: (scenario: ScenarioId | null) => void;
}) {
  const name = useId();
  const games = [
    { id: 'classic', on: value === null, pick: null },
    { id: 'seas', on: value !== null, pick: value ?? FIRST },
  ] as const;
  return (
    <fieldset className="game-choice" aria-label={s('game')} data-testid="game-choice">
      {games.map(({ id, on, pick }) => (
        <label key={id} className="card-row opponent-card game-card" data-testid={`game-${id}`}>
          <input
            type="radio"
            name={name}
            checked={on}
            aria-label={s(id)}
            onChange={() => {
              onChange(pick);
            }}
          />
          {pick === null ? (
            <MapThumb shape={STANDARD} className="thumb-row" />
          ) : (
            <ScenarioThumb id={pick} players={players} className="thumb-row" />
          )}
          <span className="min-w-0">
            <span className="opponent-name">{s(id)}</span>
            <span className="game-about">{s(`${id}.about`)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

const about = (id: ScenarioId) => s(`${id}.about`, { n: SCENARIOS[id].islandBonus });

/** What a scenario is: map, name, points, players and what is special about it. */
function ScenarioFace({ id, players }: { id: ScenarioId; players: number }) {
  return (
    <>
      <ScenarioThumb id={id} players={players} className="scenario-map" />
      <span className="scenario-text">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="opponent-name">{s(id)}</span>
          <span className="chip" title={s('target', { n: SCENARIOS[id].victoryTarget })}>
            <Art name="star" size={16} />
            {SCENARIOS[id].victoryTarget}
            <span className="sr-only">{s('target', { n: SCENARIOS[id].victoryTarget })}</span>
          </span>
          <span className="chip px-2 scenario-players">{s('players', { n: '2–4' })}</span>
        </span>
        <span className="text-sm leading-snug font-bold">{about(id)}</span>
      </span>
    </>
  );
}

/** The scenario that is played. With more than one to choose from, a tap opens them all. */
export function ScenarioCard({
  value,
  players,
  onChange,
}: {
  value: ScenarioId;
  players: number;
  /** Null for everybody who only reads it. */
  onChange: ((scenario: ScenarioId) => void) | null;
}) {
  const [open, setOpen] = useState(false);
  // So that the game itself starts without a wait.
  useEffect(() => {
    loadSeas().catch(() => undefined);
  }, []);
  const face = <ScenarioFace id={value} players={players} />;
  if (onChange === null || ALL.length < 2)
    return (
      <div className="card-row scenario" data-testid="scenario">
        {face}
      </div>
    );
  return (
    <>
      <button
        type="button"
        className="card-row scenario"
        data-testid="scenario"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        {face}
        <Art name="chevron" size={18} />
      </button>
      {open ? (
        <Dialog
          title={s('pick')}
          wide
          testId="scenarios"
          onClose={() => {
            setOpen(false);
          }}
        >
          <div className="scenario-grid">
            {ALL.map((id, i) => (
              <button
                key={id}
                type="button"
                className="card-row scenario"
                aria-current={i === ALL.indexOf(value) || undefined}
                onClick={() => {
                  setOpen(false);
                  onChange(id);
                }}
              >
                <ScenarioFace id={id} players={players} />
                {i === ALL.indexOf(value) ? <Art name="check" size={22} /> : null}
              </button>
            ))}
          </div>
        </Dialog>
      ) : null}
    </>
  );
}

/** Against the computer Seas has one opponent for now. */
export function SeasOpponent() {
  return (
    <div className="card-row seas-opponent" data-testid="opponent-simple">
      <Portrait level="relaxed" size={52} />
      <span className="min-w-0">
        <span className="opponent-name">{s('simple')}</span>
        <span className="block text-sm leading-tight font-bold">{s('simple.about')}</span>
      </span>
    </div>
  );
}

export const simpleName = (): string => s('simple');
