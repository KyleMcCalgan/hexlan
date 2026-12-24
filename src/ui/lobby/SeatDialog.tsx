import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import type { LobbySeat, LobbyState } from '@/protocol';
import { paintOf } from '@/session';
import { useSessionStore, type ActiveSession } from '@/stores';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { colourIndex } from '../game/format';
import { useObservable } from '../hooks/use-observable';
import { SamePlayerChoice } from '../leaderboard/SamePlayer';
import { othersOf } from './others';
import { PaintChoice } from './PaintChoice';
import { PaintPicker } from './PaintPicker';

/** Name and colour of a seat; the host can also remove the player. Any colour is a second step of the same dialog. */
export function SeatDialog({
  seat,
  lobby,
  session,
  onPaint,
  onClose,
}: {
  seat: LobbySeat;
  lobby: LobbyState;
  session: ActiveSession;
  /** The player of this phone has chosen a colour for themselves. */
  onPaint: (paint: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(seat.name);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const anyButton = useRef<HTMLButtonElement>(null);
  const cameBack = useRef(false);
  useEffect(() => {
    // The picker took the focus along when it went.
    if (!picking && cameBack.current) anyButton.current?.focus();
    cameBack.current = picking;
  }, [picking]);
  const rejection = useObservable(session.lastRejection);
  const beaten = rejection === 'COLOUR_TAKEN';
  // The player's own name and colour are remembered for the next game (D-081).
  const mine = seat.seat === session.mySeat.get();
  const shape = seat.colour === null ? 1 : colourIndex(seat.colour);
  const paint = paintOf({ colour: seat.colour ?? 'c1', paint: seat.paint });
  const others = othersOf(lobby, seat.seat);

  const change = async (patch: { name?: string; paint?: string }): Promise<boolean> => {
    const r =
      session.role === 'host'
        ? await session.setSeatProfile(seat.seat, patch)
        : await session.setProfile(patch);
    const reason = r.ok ? null : r.error.code === 'REFUSED' ? r.error.reason : r.error.code;
    // A colour somebody else got first has words of its own, below.
    setError(
      reason === null || reason === 'COLOUR_TAKEN' ? null : t('lobby.editFailed', { reason }),
    );
    return r.ok;
  };
  const choose = (next: string) => {
    session.clearRejection();
    if (mine) onPaint(next);
    void change({ paint: next });
  };
  const close = () => {
    if (beaten) session.clearRejection();
    onClose();
  };
  const saveName = async () => {
    if (draft.trim() === '') return;
    if (draft !== seat.name) {
      if (!(await change({ name: draft }))) return;
      if (mine) useSessionStore.getState().setPlayerName(draft.trim());
    }
    close();
  };
  const notices = (
    <>
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {error}
        </p>
      )}
      {beaten ? (
        <p role="alert" className="menu-notice">
          {t('lobby.colourTaken')}
        </p>
      ) : null}
    </>
  );

  return (
    <Dialog
      title={picking ? t('picker.any') : t(`seat.${seat.seat}`)}
      onClose={close}
      onStepBack={
        picking
          ? () => {
              setPicking(false);
            }
          : undefined
      }
      testId="seat-dialog"
    >
      {notices}
      {picking ? (
        <PaintPicker
          seat={shape}
          start={paint}
          others={others}
          onBack={() => {
            setPicking(false);
          }}
          onUse={(next) => {
            choose(next);
            setPicking(false);
          }}
        />
      ) : (
        <>
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void saveName();
            }}
          >
            <label>
              <span className="group-title block">{t('lobby.rename')}</span>
              <input
                type="text"
                value={draft}
                maxLength={20}
                onChange={(event) => {
                  setDraft(event.target.value);
                }}
                className="field text-center"
              />
            </label>
            <Button
              type="submit"
              variant="confirm"
              disabledReason={draft.trim() === '' ? t('home.nameNeeded') : undefined}
            >
              {t('lobby.setName')}
            </Button>
          </form>
          <PaintChoice
            seat={shape}
            value={paint}
            others={others}
            onChange={choose}
            onAny={() => {
              setPicking(true);
            }}
            anyRef={anyButton}
          />
          <SamePlayerChoice session={session} lobby={lobby} seat={seat} onDone={close} />
          {session.role === 'host' && !seat.isHost && lobby.status === 'open' ? (
            <Button
              variant="danger"
              onClick={() => {
                void session.kick(seat.seat);
                close();
              }}
            >
              {t('lobby.kick')}
            </Button>
          ) : null}
        </>
      )}
    </Dialog>
  );
}
