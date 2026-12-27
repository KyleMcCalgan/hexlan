import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GameReplay, SeatId } from '@/engine';
import { t } from '@/i18n';
import { eventsOf, replayTables, replayView, turnStarts } from '@/session';
import { useBoardStore, useReplayStore, useScreenStore } from '@/stores';
import { Art, Die } from '../art';
import { PaintScope } from '../board/SeatPaints';
import { Dialog } from '../components/Dialog';
import { MenuPage, Waiting } from '../components/MenuPage';
import { Board3D } from '../game/Board3D';
import { FlatBoard } from '../game/FlatBoard';
import { seatName } from '../game/format';
import { PlayerDetails } from '../game/PlayerDetails';
import { showFrom } from '../game/show';
import { useBack } from '../hooks/use-back';
import { useUpright } from '../hooks/use-upright';
import { WatchBar } from '../replays/WatchBar';
import { DEEP_ICON, FLAT_ICON, RoundButton, Transport } from '../replays/WatchControls';
import { WatchHand, WatchSeat } from '../replays/WatchSeat';
import {
  SPEEDS,
  STEP_MS,
  cardsText,
  handChanges,
  replayPaints,
  stepDice,
  stepLines,
  stepTitle,
  turnBack,
  turnOn,
} from '../replays/watch-model';
import '../theme/replay-watch.css';

/** Watching one finished game (D-096). Loaded on demand. */
export function ReplayScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  const watching = useReplayStore((s) => s.watching);
  const open = useReplayStore((s) => s.open);
  const players = useReplayStore((s) => s.games.find((g) => g.gameId === s.watching)?.players);
  const paints = useMemo(() => replayPaints(players ?? []), [players]);
  const [read, setRead] = useState<{ id: string; game: GameReplay | null } | null>(null);
  useEffect(() => {
    if (watching === null) {
      navigate('replays');
      return;
    }
    let left = false;
    void open(watching)
      .catch(() => null)
      .then((game) => {
        if (!left) setRead({ id: watching, game });
      });
    return () => {
      left = true;
    };
  }, [watching, open, navigate]);

  const back = () => {
    navigate('replays');
  };
  const current = read?.id === watching ? read : null;
  const game = current?.game;
  if (game === undefined || game === null) {
    return (
      <MenuPage
        title={t('replay.title')}
        testId="replay"
        onBack={back}
        backLabel={t('replay.back')}
      >
        {game === undefined ? (
          <Waiting>{t('replay.loading')}</Waiting>
        ) : (
          <p role="alert" className="menu-notice">
            {t('replay.damaged')}
          </p>
        )}
      </MenuPage>
    );
  }
  return (
    <PaintScope paints={paints}>
      <Watch key={game.gameId} game={game} onBack={back} />
    </PaintScope>
  );
}

function Watch({ game, onBack }: { game: GameReplay; onBack: () => void }) {
  useBack(onBack);
  const tables = useMemo(() => replayTables(game), [game]);
  const starts = useMemo(() => turnStarts(tables), [tables]);
  const end = tables.length - 1;
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const flat = useBoardStore((s) => s.choice) === 'flat';
  const [no3D, setNo3D] = useState(false);
  /** Why the board cannot be changed, until the next step. */
  const [note, setNote] = useState(false);
  const [about, setAbout] = useState<SeatId | null>(null);
  const upright = useUpright();
  const foot = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const play = useRef<HTMLButtonElement>(null);

  const table = tables[position] ?? game.start;
  const view = useMemo(() => replayView(game, table), [game, table]);
  const events = eventsOf(game, position);
  const lit = useMemo(() => {
    const show = showFrom(eventsOf(game, position), view);
    const look = show?.kind === 'robber' ? ('robber' as const) : ('gain' as const);
    return (show?.lit ?? []).map((id) => ({
      id,
      look,
      pays: look === 'gain' && (show?.flights.length ?? 0) > 0,
    }));
  }, [game, position, view]);
  const lines = position === 0 ? [t('replay.start')] : stepLines(events, view);
  const dice = stepDice(events);

  /** Any step taken by hand stops the playing. */
  const go = (to: number) => {
    setPlaying(false);
    setNote(false);
    setPosition(Math.min(end, Math.max(0, to)));
  };
  const toggle = () => {
    setNote(false);
    if (!playing && position === end) setPosition(0);
    setPlaying(!playing);
  };

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      setNote(false);
      setPosition(position + 1);
      if (position + 1 >= end) setPlaying(false);
    }, STEP_MS / speed);
    return () => {
      window.clearTimeout(timer);
    };
  }, [playing, position, speed, end]);
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') setPlaying(false);
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, []);
  useEffect(() => {
    play.current?.focus();
  }, []);

  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  useLayoutEffect(() => {
    keys.current = (e) => {
      if (about !== null || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const on = e.target instanceof Element ? e.target : null;
      if (e.key === 'Escape') onBack();
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !on?.closest('input')) {
        const by = e.key === 'ArrowLeft' ? -1 : 1;
        if (!e.shiftKey) go(position + by);
        else go(by < 0 ? turnBack(starts, position) : turnOn(starts, position, end));
      } else if (e.key === ' ' && !on?.closest('button, input')) toggle();
      else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      keys.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useLayoutEffect(() => {
    const el = foot.current;
    if (el === null) return;
    const observer = new ResizeObserver(() => {
      setRoom(Math.round(el.offsetHeight));
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  const half = Math.ceil(view.seatOrder.length / 2);
  const seats = (ids: readonly SeatId[]) =>
    ids.map((id) => (
      <li key={id}>
        <WatchSeat
          view={view}
          table={table}
          id={id}
          changes={handChanges(tables[position - 1], table, id)}
          onOpen={() => {
            setPlaying(false);
            setAbout(id);
          }}
        />
      </li>
    ));
  const detail = about === null ? undefined : table.open[about];
  const board = {
    view,
    targets: [],
    chosen: null,
    lit,
    alarm: false,
    room: upright ? room : null,
    onPick: () => undefined,
  };

  return (
    <main
      className={`game sea watch ${upright ? 'upright' : ''}`}
      style={{ ['--foot' as string]: `${room}px` }}
      data-testid="replay"
      data-position={position}
    >
      <h1 className="sr-only">{t('replay.title')}</h1>
      <div className="watch-board absolute inset-0">
        {flat || no3D ? (
          <FlatBoard {...board} />
        ) : (
          <Board3D
            key={view.seed}
            {...board}
            onFail={() => {
              setNo3D(true);
            }}
          />
        )}
      </div>
      <div className="watch-seats" role="group" aria-label={t('replay.players')}>
        <ul>{seats(view.seatOrder.slice(0, half))}</ul>
        <ul>{seats(view.seatOrder.slice(half))}</ul>
      </div>
      <div className="watch-foot" ref={foot}>
        <RoundButton label={t('replay.back')} className="watch-back" onClick={onBack}>
          <Art name="chevron" size={24} className="-scale-x-100" />
        </RoundButton>
        <div
          className="watch-caption"
          aria-live={playing ? 'off' : 'polite'}
          aria-atomic="true"
          data-testid="caption"
          data-board-avoid=""
        >
          <p className="watch-title">{stepTitle(table, position, end)}</p>
          <p className="watch-words" aria-hidden="true">
            {dice === null || note ? null : (
              <span className="watch-dice">
                <Die value={dice[0]} size={18} />
                <Die value={dice[1]} size={18} />
              </span>
            )}
            {note ? t('menu.no3D') : lines.join(' ')}
          </p>
          <p className="sr-only">{note ? t('menu.no3D') : lines.join(' ')}</p>
        </div>
        <RoundButton
          label={t(flat || no3D ? 'menu.board3D' : 'menu.boardFlat')}
          className="watch-view"
          off={false}
          onClick={() => {
            if (no3D) {
              setPlaying(false);
              setNote(true);
            } else useBoardStore.getState().setChoice(flat ? '3d' : 'flat');
          }}
        >
          {flat || no3D ? DEEP_ICON : FLAT_ICON}
        </RoundButton>
        <WatchBar position={position} end={end} onJump={go} />
        <div className="watch-transport">
          <Transport
            position={position}
            end={end}
            playing={playing}
            speed={speed}
            playRef={play}
            onTurnBack={() => {
              go(turnBack(starts, position));
            }}
            onMoveBack={() => {
              go(position - 1);
            }}
            onPlay={toggle}
            onMoveOn={() => {
              go(position + 1);
            }}
            onTurnOn={() => {
              go(turnOn(starts, position, end));
            }}
            onSpeed={() => {
              setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1);
            }}
          />
        </div>
      </div>
      {about === null || detail === undefined ? null : (
        <Dialog
          wide
          title={seatName(view, about)}
          onClose={() => {
            setAbout(null);
          }}
        >
          <div className="watch-open" data-testid="open-cards">
            <WatchHand
              hand={detail.hand}
              changes={handChanges(tables[position - 1], table, about)}
            />
            <p>{cardsText(detail.cards)}</p>
          </div>
          <PlayerDetails
            view={replayView(game, table, about)}
            id={about}
            offline={false}
            tradeReason={undefined}
            onTrade={null}
          />
        </Dialog>
      )}
    </main>
  );
}
