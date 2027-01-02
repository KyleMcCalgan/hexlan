import { useEffect, useRef, useState } from 'react';
import type { ScenarioId } from '@/engine';
import { t } from '@/i18n';
import { useProfileStore, useScreenStore, useSessionStore } from '@/stores';
import { Button } from '../components/Button';
import { Waiting } from '../components/MenuPage';
import { GameChoice, ScenarioCard, SeasOpponent, simpleName } from '../seas/choose';
import { OpponentCards } from './OpponentCards';

/** The second step of the Play window: which opponent, and then straight into the game or past the rules first. */
export function OpponentStep({ name }: { name: string }) {
  const navigate = useScreenStore((s) => s.navigate);
  const playComputer = useSessionStore((s) => s.playComputer);
  const level = useProfileStore((s) => s.opponent) ?? 'relaxed';
  const setOpponent = useProfileStore((s) => s.setOpponent);
  // A game started before the player's id is known would count as a guest's.
  const known = useProfileStore((s) => s.playerId !== null);
  /** The scenario of Seas, or null for the ordinary game. */
  const [scenario, setScenario] = useState<ScenarioId | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** False once the window is gone: what was asked for is not wanted any more. */
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  const open = async (lobby: boolean) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setOpponent(level);
    const seas = scenario === null ? null : { level: 'relaxed' as const, name: simpleName() };
    const r = await playComputer(seas?.level ?? level, name, seas?.name ?? t(`computer.${level}`), {
      lobby,
      scenario,
      wanted: () => shown.current,
    });
    if (!shown.current) return;
    if (r.ok) {
      navigate(lobby ? 'lobby' : 'game');
      return;
    }
    setBusy(false);
    const reason = r.error.code === 'REFUSED' ? r.error.reason : r.error.code;
    setError(
      reason === 'OPPONENT_UNAVAILABLE'
        ? t('computer.loadFailed')
        : t('home.hostFailed', { reason }),
    );
  };
  const notYet = known ? undefined : t('computer.notYet');

  return (
    <div className="opponent-step">
      <GameChoice value={scenario} players={2} onChange={setScenario} />
      {scenario === null ? (
        <OpponentCards value={level} onChange={setOpponent} />
      ) : (
        <div className="seas-step">
          <ScenarioCard value={scenario} players={2} onChange={setScenario} />
          <SeasOpponent />
        </div>
      )}
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {error}
        </p>
      )}
      {busy ? (
        <Waiting>{t('computer.opening')}</Waiting>
      ) : (
        <div className="opponent-actions">
          <Button
            variant="primary"
            large
            disabledReason={notYet}
            onClick={() => {
              void open(false);
            }}
          >
            {t('computer.play')}
          </Button>
          <Button
            large
            disabledReason={notYet}
            onClick={() => {
              void open(true);
            }}
          >
            {t(scenario === null ? 'computer.setUp' : 'lobby.rules')}
          </Button>
        </div>
      )}
    </div>
  );
}
