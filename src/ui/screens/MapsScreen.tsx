import { useEffect, useMemo, useState } from 'react';
import type { GameMap } from '@/engine';
import { t } from '@/i18n';
import { MAP_LIMITS } from '@/session';
import { useHistoryStore, useMapStore, useScreenStore, useSessionStore } from '@/stores';
import { Button } from '../components/Button';
import { MenuPage } from '../components/MenuPage';
import { copyName, playCounts } from '../maps/list';
import { MapDetails } from '../maps/MapDetails';
import { MapList } from '../maps/MapList';
import { DrawButton, NoMaps } from '../maps/NoMaps';

/** The maps on this device (D-084): find one, name it, tag it, change it, or play on it. */
export function MapsScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  const session = useSessionStore((s) => s.session);
  const maps = useMapStore((s) => s.maps);
  const durable = useMapStore((s) => s.durable);
  const games = useHistoryStore((s) => s.games);
  const plays = useMemo(() => playCounts(games), [games]);
  const [open, setOpen] = useState<{ id: string; isCopy: boolean } | null>(null);
  const [removed, setRemoved] = useState<{ name: string; undo: () => void } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const entry = maps.find((m) => m.id === open?.id);
  const playerName = useSessionStore((s) => s.playerName).trim();
  // Without a game, playing a map opens a lobby on it; in somebody else's game it is not this player's choice.
  const canPlay = session === null || (session.role === 'host' && session.status.get() === 'lobby');

  useEffect(() => {
    // Home may have been scrolled down to the button.
    window.scrollTo(0, 0);
  }, []);

  const show = (next: typeof open) => {
    setOpen(next);
    setError(null);
  };
  const play = async (map: GameMap) => {
    if (session === null) {
      const made = useSessionStore.getState().createHost(playerName);
      if (!made.ok) {
        setError(t('home.hostFailed', { reason: made.error.code }));
        return;
      }
    }
    const host = useSessionStore.getState().session;
    if (host?.role !== 'host') return;
    const r = await host.updateConfig({ board: { map } });
    if (r.ok) navigate('lobby');
    else
      setError(
        t('maps.playFailed', {
          reason: r.error.code === 'REFUSED' ? r.error.reason : r.error.code,
        }),
      );
  };

  return (
    <MenuPage title={t('maps.title')} wide testId="maps">
      <div className="map-wide">
        {durable === false ? (
          <p role="status" className="menu-notice text-sm">
            {t('maps.notKept')}
          </p>
        ) : null}
        {removed === null ? null : (
          <div
            role="status"
            className="menu-notice menu-sticky flex items-center justify-between gap-2"
          >
            <span className="min-w-0 truncate">{t('maps.removed', { name: removed.name })}</span>
            <Button
              onClick={() => {
                removed.undo();
                setRemoved(null);
              }}
            >
              {t('maps.undo')}
            </Button>
          </div>
        )}
        {maps.length === 0 ? (
          <NoMaps />
        ) : (
          <MapList
            onPick={({ id }) => {
              show({ id, isCopy: false });
            }}
          />
        )}
        <div className="map-foot">
          <DrawButton primary />
          <Button
            large
            onClick={() => {
              // The lobby leads on to the game when that has begun meanwhile.
              navigate(session === null ? 'home' : 'lobby');
            }}
          >
            {t('common.back')}
          </Button>
        </div>
      </div>
      {entry === undefined || open === null ? null : (
        <MapDetails
          key={entry.id}
          entry={entry}
          plays={plays.get(entry.id) ?? 0}
          isCopy={open.isCopy}
          error={error}
          onPlay={
            canPlay
              ? () => {
                  void play(entry.map);
                }
              : null
          }
          needName={session === null && playerName === ''}
          onCopy={() => {
            const names = maps.map((m) => m.map.name);
            const name = copyName(entry.map.name, names, MAP_LIMITS.nameLength);
            const id = useMapStore.getState().copy(entry.id, name);
            if (id !== null) show({ id, isCopy: true });
          }}
          onRemove={() => {
            const undo = useMapStore.getState().remove(entry.id);
            setRemoved({ name: entry.map.name, undo });
            show(null);
          }}
          onClose={() => {
            show(null);
          }}
        />
      )}
    </MenuPage>
  );
}
