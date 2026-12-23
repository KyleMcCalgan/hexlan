import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import { useReplayStore, useScreenStore } from '@/stores';
import { Art } from '../art';
import { Button } from '../components/Button';
import { MenuPage } from '../components/MenuPage';
import { ReplayItem } from '../replays/ReplayItem';
import { ReplayOptions } from '../replays/ReplayOptions';
import { ReplaySettings } from '../replays/ReplaySettings';
import { titleOf } from '../replays/replay-text';
import '../theme/replays.css';

/** A long collection is shown this many games at a time. */
const PAGE = 24;
const LOOKS = ['cards', 'list'] as const;

/** The finished games on this phone (D-096). Loaded on demand. */
export function ReplaysScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  const games = useReplayStore((s) => s.games);
  const look = useReplayStore((s) => s.look);
  const durable = useReplayStore((s) => s.durable);
  const full = useReplayStore((s) => s.full);
  const saving = useReplayStore((s) => s.saving);
  const [shown, setShown] = useState(PAGE);
  const [settings, setSettings] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ id: string; title: string; undo: () => void } | null>(
    null,
  );
  /** What gets the focus once it is on the screen: the element it was on has gone. */
  const focus = useRef<string | null>(null);
  const game = games.find((g) => g.gameId === open);

  useEffect(() => {
    // Home may have been scrolled down to the button.
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    if (focus.current === null) return;
    const found = document.querySelector<HTMLElement>(focus.current);
    if (found === null) return;
    focus.current = null;
    found.focus();
  });

  const watch = (gameId: string) => {
    useReplayStore.getState().watch(gameId);
    navigate('replay');
  };
  const close = () => {
    focus.current = `[data-more="${open ?? ''}"]`;
    setOpen(null);
  };
  const remove = async (gameId: string, title: string) => {
    setOpen(null);
    const undo = await useReplayStore.getState().remove(gameId);
    setRemoved({ id: gameId, title, undo });
    focus.current = '[data-testid="replay-removed"] button';
  };

  return (
    <MenuPage title={t('replays.title')} wide testId="replays">
      <div className="replay-wide">
        <div className="replay-top">
          <fieldset className="bar replay-looks" aria-label={t('replays.look')}>
            {LOOKS.map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="replay-look"
                  value={value}
                  checked={look === value}
                  onChange={() => {
                    useReplayStore.getState().setLook(value);
                  }}
                />
                <span>{t(`replays.look.${value}`)}</span>
              </label>
            ))}
          </fieldset>
          <Button
            className="replay-gear"
            aria-label={t('replays.settings')}
            aria-haspopup="dialog"
            onClick={() => {
              setSettings(true);
            }}
          >
            <Gear />
          </Button>
        </div>
        {durable === false ? (
          <p role="status" className="menu-notice text-sm">
            {t('replays.notKept')}
          </p>
        ) : null}
        {full ? (
          <p role="alert" className="menu-notice text-sm">
            {t('replays.full')}
          </p>
        ) : null}
        {removed === null ? null : (
          <div
            role="status"
            data-testid="replay-removed"
            className="menu-notice menu-sticky flex items-center justify-between gap-2"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {t('replays.deleted', { title: removed.title })}
            </span>
            <Button
              onClick={() => {
                removed.undo();
                setRemoved(null);
                focus.current = `[data-more="${removed.id}"]`;
              }}
            >
              {t('replays.undo')}
            </Button>
          </div>
        )}
        {games.length === 0 ? (
          <div
            className="flex flex-col items-center gap-2 py-4 text-center"
            data-testid="no-replays"
          >
            <Art name="replay" size={72} />
            <p className="text-lg font-extrabold">{t('replays.empty')}</p>
            <p className="text-sm text-ink-700">
              {t(saving ? 'replays.emptyHelp' : 'replays.emptyOff')}
            </p>
          </div>
        ) : (
          <ul
            className={look === 'cards' ? 'replay-cards' : 'replay-list'}
            aria-label={t('replays.list')}
          >
            {games.slice(0, shown).map((g) => (
              <ReplayItem
                key={g.gameId}
                game={g}
                card={look === 'cards'}
                onWatch={() => {
                  watch(g.gameId);
                }}
                onOptions={() => {
                  setOpen(g.gameId);
                }}
              />
            ))}
          </ul>
        )}
        {games.length <= shown ? null : (
          <div className="text-center">
            <Button
              onClick={() => {
                setShown(shown + PAGE);
                focus.current = `[data-watch="${games[shown]?.gameId ?? ''}"]`;
              }}
            >
              {t('replays.more')}
            </Button>
          </div>
        )}
        <div className="replay-foot">
          <Button
            large
            onClick={() => {
              navigate('home');
            }}
          >
            {t('common.back')}
          </Button>
        </div>
      </div>
      {game === undefined ? null : (
        <ReplayOptions
          key={game.gameId}
          game={game}
          onWatch={() => {
            watch(game.gameId);
          }}
          onDelete={() => {
            void remove(game.gameId, titleOf(game));
          }}
          onClose={close}
        />
      )}
      {settings ? (
        <ReplaySettings
          onClose={() => {
            setSettings(false);
            focus.current = '.replay-gear';
          }}
        />
      ) : null}
    </MenuPage>
  );
}

function Gear() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M10 2h4l.6 2.7 1.7.7 2.3-1.5 2.8 2.8-1.5 2.3.7 1.7 2.7.6v4l-2.7.6-.7 1.7 1.5 2.3-2.8 2.8-2.3-1.5-1.7.7L14 22h-4l-.6-2.7-1.7-.7-2.3 1.5-2.8-2.8 1.5-2.3-.7-1.7L.7 12.7v-4l2.7-.6.7-1.7-1.5-2.3 2.8-2.8 2.3 1.5 1.7-.7zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"
        transform="translate(1.2 1.1) scale(.9)"
      />
    </svg>
  );
}
