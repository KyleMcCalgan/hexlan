/**
 * Protocol constants. RECOMMENDED starting values from docs/04-networking/message-protocol.md;
 * they are tuned on real devices in the networking milestones.
 */
export const MAX_MESSAGE_BYTES = 16 * 1024;
export const HEARTBEAT_MS = 3_000;
export const HELLO_DEADLINE_MS = 5_000;
export const ACTION_RESPONSE_DEADLINE_MS = 10_000;
export const PRESENCE_UNSTABLE_MS = 6_000;
export const PRESENCE_OFFLINE_MS = 15_000;
export const IDEMPOTENCY_WINDOW = 64;
export const MAX_NAME_LENGTH = 20;
export const MAX_APP_VERSION_LENGTH = 32;
export const MAX_DETAIL_LENGTH = 200;
/** Old games exchanged when two phones connect (D-081): both limits keep a message under MAX_MESSAGE_BYTES. */
export const HISTORY_IDS_PER_MESSAGE = 200;
export const HISTORY_RECORDS_PER_MESSAGE = 5;
/**
 * A finished game's moves are sent in parts (D-096), filled by size; the counts are what a receiver accepts. A move is
 * mostly about 60 bytes.
 */
export const REPLAY_MOVES_PER_PART = 400;
export const REPLAY_MAX_PARTS = 128;
/** Replays one phone sends another after they have met again, the newest first. */
export const REPLAYS_PER_CONNECTION = 5;
