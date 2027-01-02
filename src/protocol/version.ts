/**
 * Wire-compatibility version. A host refuses clients with a different value.
 * 2: GAME_SUMMARY after the end (D-073).
 * 3: 3 to 20 points to win; an older app would drop such a lobby (D-074).
 * 4: the turn timer: three new rule options and CLOCK (D-077).
 * 5: player ids, the finished game's record and the exchange of old records (D-081), port rates (D-080).
 * 6: drawn maps and supplies in the rules (D-084).
 * 7: free player colours in the lobby and in the finished game's record (D-090).
 * 8: REPLAY, the moves of a finished game, and `wants` in HISTORY_HAVE (D-096).
 * 9: GAME_STATS, the public totals while the game runs (D-110).
 * 10: badges: shown in the lobby, noted in the finished game's record, and BADGE_EARNED / BADGE_NEWS (D-111).
 * 11: `times` in GAME_SUMMARY, how long each player took (D-116).
 * 12: EMOTE / EMOTE_NEWS, a picture shown to the others for a moment (D-117).
 * 13: the rules can say that the same terrain stays apart (D-120); an older app would drop such a lobby.
 * 14: fog in the rules, in drawn maps and in the view, which then has no seed (D-129); ROBBER_HOVER / ROBBER_HOVER_NEWS
 *     (D-130).
 * 15: a drawn map can have fog on some of its tiles only (D-131); an older app would drop such a lobby.
 * 16: the Seas rules and the published rules for two: new options, actions, events and fields of the view (D-132).
 * See docs/04-networking/message-protocol.md.
 */
export const PROTOCOL_VERSION = 16;
