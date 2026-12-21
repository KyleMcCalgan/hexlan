// Public surface of the session module. See docs/02-architecture/session-abstraction.md.
// The UI imports the interfaces and types; the implementations are constructed in src/app.
export { ClientSession } from './client-session';
export type { JoinOptions } from './client-session';
export { HostSession } from './host-session';
export type { HostSessionOptions, PairingHandle, PairingPhase } from './host-session';
export { createLocalTable } from './local-table';
export type { LocalTable, LocalTableOptions } from './local-table';
export { Store } from './observable';
export type { Observable, Unsubscribe } from './observable';
export type { SessionDeps, SessionTimers } from './deps';
export type {
  CloseReason,
  ConnectionHealth,
  GameSession,
  HostControls,
  ProfilePatch,
  SessionError,
  SessionResult,
  SessionStatus,
} from './session';
