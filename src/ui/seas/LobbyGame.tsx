import type { ScenarioId } from '@/engine';
import type { LobbyState } from '@/protocol';
import { computerSeat, type HostSession, type SessionError } from '@/session';
import { t } from '@/i18n';
import { useProfileStore, useSessionStore } from '@/stores';
import { GameChoice, ScenarioCard } from './choose';
import { s } from './text';

export interface LobbyGameProps {
  lobby: LobbyState;
  /** Null for everybody but the host: they only see the scenario. */
  host: HostSession | null;
  onResult: (error: SessionError | null) => void;
}

/** Which game is played next: the ordinary one or a scenario of Seas. */
export function LobbyGame({ lobby, host, onResult }: LobbyGameProps) {
  const setStyle = useSessionStore((st) => st.setStyle);
  const { playerCount: players, seas } = lobby.config;
  const value = seas?.scenario ?? null;
  const computer = computerSeat(lobby);
  const choose = async (scenario: ScenarioId | null) => {
    if (host === null) return;
    const r = await host.applyScenario(scenario);
    onResult(r.ok ? null : r.error);
    if (!r.ok) return;
    setStyle(players === 2 ? 'twoPlayer' : 'standard');
    if (computer === null || (scenario === null) === (value === null)) return;
    const level =
      scenario === null ? (useProfileStore.getState().opponent ?? 'relaxed') : 'relaxed';
    host.setOpponent(level, scenario === null ? t(`computer.${level}`) : s('simple'));
  };
  const pick =
    host === null
      ? null
      : (scenario: ScenarioId | null) => {
          void choose(scenario);
        };
  return (
    <>
      {pick === null ? null : <GameChoice value={value} players={players} onChange={pick} />}
      {value === null ? null : <ScenarioCard value={value} players={players} onChange={pick} />}
    </>
  );
}
