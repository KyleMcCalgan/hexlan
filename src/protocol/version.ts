/**
 * Wire-compatibility version. A host refuses clients with a different value.
 * 2: GAME_SUMMARY after the end (D-073).
 * 3: 3 to 20 points to win; an older app would drop such a lobby (D-074).
 * See docs/04-networking/message-protocol.md.
 */
export const PROTOCOL_VERSION = 3;
