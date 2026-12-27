// Public surface of the protocol module. See docs/04-networking/message-protocol.md.
export { PROTOCOL_VERSION } from './version';
export * from './constants';
export * from './badge';
export * from './emote';
export * from './paint';
export * from './turn-times';
export { err, ok } from './result';
export type { Result } from './result';
export { utf8ByteLength } from './utf8';
export {
  GAME_REJECT_CODES,
  GOODBYE_REASONS,
  LOBBY_REJECT_CODES,
  MESSAGE_TYPES,
  REJECT_CODES,
  decode,
  encode,
  envelope,
  goodbyeReasonSchema,
  isCompatible,
  lobbyRejectCodeSchema,
  rejectCodeSchema,
} from './messages';
export type {
  BodyOf,
  DecodeError,
  EncodeError,
  GameRejectCode,
  GoodbyeReason,
  LobbyRejectCode,
  Message,
  MessageBody,
  MessageType,
  RejectCode,
} from './messages';
export * from './lobby';
export * from './signal';
