import { useMemo, useState } from 'react';
import { t } from '@/i18n';
import type { LobbySeat, LobbyState } from '@/protocol';
import { linkPlayer, useHistoryStore, useProfileStore, type ActiveSession } from '@/stores';
import { Button } from '../components/Button';
import { couldBe, type KnownPlayer } from './count';

function useCouldBe(lobby: LobbyState, seat: LobbySeat | undefined): KnownPlayer[] {
  const games = useHistoryStore((s) => s.games);
  const me = useProfileStore((s) => s.playerId);
  return useMemo(() => {
    if (me === null || seat?.playerId === undefined || seat.isHost || seat.isBot === true)
      return [];
    const seated = lobby.seats.flatMap((s) => s.playerId ?? []);
    return couldBe(games, me, seat.playerId, seated);
  }, [games, me, lobby, seat]);
}

const together = (p: KnownPlayer): string =>
  p.games === 1 ? t('same.game') : t('same.games', { n: p.games });

const plain = (name: string): string => name.trim().toLowerCase();

/**
 * For the host (D-083): somebody has joined under the name of a player from earlier games, on a phone nobody knows.
 * Most likely that phone has lost its data, and one tap gives the player their score back.
 */
export function SamePlayerNotice({
  session,
  lobby,
}: {
  session: ActiveSession;
  lobby: LobbyState;
}) {
  const games = useHistoryStore((s) => s.games);
  const [no, setNo] = useState<readonly string[]>([]);
  const stranger = lobby.seats.find(
    (s) =>
      !s.isHost &&
      s.playerId !== undefined &&
      !no.includes(s.playerId) &&
      !games.some((g) => g.players.some((p) => p.playerId === s.playerId)),
  );
  const known = useCouldBe(lobby, stranger).find(
    (p) => plain(p.name) === plain(stranger?.name ?? ''),
  );
  if (session.role !== 'host' || lobby.status !== 'open') return null;
  if (stranger === undefined || known === undefined) return null;
  const { playerId, seat } = stranger;
  return (
    <div role="status" data-testid="same-player" className="menu-notice flex flex-col gap-2">
      <span>{t('same.ask', { name: known.name, games: together(known) })}</span>
      <span className="flex gap-2">
        <Button
          variant="confirm"
          className="grow"
          onClick={() => {
            linkPlayer(session, seat, known.id);
          }}
        >
          {t('same.yes')}
        </Button>
        <Button
          className="grow"
          onClick={() => {
            if (playerId !== undefined) setNo([...no, playerId]);
          }}
        >
          {t('same.no')}
        </Button>
      </span>
    </div>
  );
}

/** The same by hand, for a player who has taken another name. It cannot be undone, so it takes two taps. */
export function SamePlayerChoice({
  session,
  lobby,
  seat,
  onDone,
}: {
  session: ActiveSession;
  lobby: LobbyState;
  seat: LobbySeat;
  onDone: () => void;
}) {
  const known = useCouldBe(lobby, seat);
  const [picked, setPicked] = useState<KnownPlayer | null>(null);
  if (session.role !== 'host' || lobby.status !== 'open' || known.length === 0) return null;
  return (
    <details className="flex flex-col gap-2" data-testid="same-choice">
      <summary className="group-title min-h-11 content-center">{t('same.title')}</summary>
      {picked === null ? (
        <div className="flex flex-col gap-2">
          {known.map((p) => (
            <Button
              key={p.id}
              onClick={() => {
                setPicked(p);
              }}
            >
              {t('same.pick', { name: p.name, games: together(p) })}
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p>{t('same.sure', { name: picked.name })}</p>
          <Button
            variant="confirm"
            onClick={() => {
              linkPlayer(session, seat.seat, picked.id);
              onDone();
            }}
          >
            {t('same.yes')}
          </Button>
          <Button
            onClick={() => {
              setPicked(null);
            }}
          >
            {t('common.cancel')}
          </Button>
        </div>
      )}
    </details>
  );
}
