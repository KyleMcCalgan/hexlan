import { useEffect, useRef, useState, type ComponentType } from 'react';
import { t } from '@/i18n';
import { atTheStart, useSoundStore } from '@/stores';
import { Die } from '../art';
import { Harmless } from '../components/quietly';
import { roll, type Roll } from './roll';

type Game = ComponentType<{ onClose: () => void }>;

/** As long as the tumble in home.css. */
const TUMBLE_MS = 550;
/** Time to see the seven before the game covers it. */
const SEVEN_MS = 700;
const AT_REST: Roll = [5, 3];

const load = (): Promise<Game | null> =>
  import('./FlightGame').then(
    (m) => m.FlightGame,
    () => null,
  );

/** The dice on the name of the app. They roll when tapped, and a seven opens the hidden game (D-123). */
export function LogoDice() {
  const play = useSoundStore((s) => s.play);
  const [dice, setDice] = useState(AT_REST);
  const [rolling, setRolling] = useState(false);
  const [Game, setGame] = useState<Game | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const before = useRef(0);
  const played = useRef(false);
  /** Rolled with the keyboard and not with a finger. */
  const keys = useRef(false);
  const timers = useRef<number[]>([]);
  const here = useRef(true);

  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      timers.current.forEach(clearTimeout);
    };
  }, []);

  // Only now: while the game is there it keeps the focus to itself. After a finger there is no focus to give back, and
  // its ring would give the dice away.
  useEffect(() => {
    if (Game === null && played.current && keys.current) button.current?.focus();
    played.current = Game !== null;
  }, [Game]);

  const tap = () => {
    if (busy.current) return;
    busy.current = true;
    const next = roll(Math.random, before.current);
    const seven = next[0] + next[1] === 7;
    before.current = seven ? 0 : before.current + 1;
    const game = load();
    play('dice');
    setRolling(true);
    const open = async () => {
      busy.current = false;
      const Loaded = await game;
      // Not over a dialog or another page that was opened in the meantime.
      if (Loaded === null || !here.current || !atTheStart()) return;
      // Otherwise the browser gives the focus back by itself.
      if (!keys.current) button.current?.blur();
      setGame(() => Loaded);
    };
    timers.current = [
      // The other side shows while the die is upside down.
      window.setTimeout(setDice, TUMBLE_MS / 2, next),
      window.setTimeout(() => {
        setRolling(false);
        if (seven) play('seven');
        else busy.current = false;
      }, TUMBLE_MS),
      ...(seven ? [window.setTimeout(() => void open(), TUMBLE_MS + SEVEN_MS)] : []),
    ];
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className="logo-dice"
        aria-label={t('act.roll')}
        data-rolling={rolling}
        onClick={(event) => {
          // The dice have a sound of their own: this keeps the click from useTapSounds.
          event.stopPropagation();
          keys.current = event.detail === 0;
          tap();
        }}
      >
        <Die value={dice[0]} size={52} turn={-10} />
        <Die value={dice[1]} size={52} turn={8} />
      </button>
      {Game === null ? null : (
        <Harmless>
          <Game
            onClose={() => {
              setGame(null);
              setDice(AT_REST);
            }}
          />
        </Harmless>
      )}
    </>
  );
}
