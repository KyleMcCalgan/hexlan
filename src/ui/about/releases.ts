import type { AboutKey } from '@/i18n';

/** What stands beside a line: a picture of the interface, one drawn for this page (pictures.tsx), or a badge. */
export type NotePicture =
  | 'smile'
  | 'bank'
  | 'flat'
  | 'trade'
  | 'star'
  | 'scroll'
  | 'badge-gold'
  | 'badge-stone'
  | 'laurel'
  | 'badge-starlight'
  | 'check'
  | 'computer'
  | 'cards'
  | 'race'
  | 'grain'
  | 'list'
  | 'chart'
  | 'replay'
  | 'book'
  | 'tiles'
  | 'knight'
  | 'back'
  | 'colours'
  | 'map'
  | 'upright'
  | 'trophy'
  | 'sound'
  | 'island'
  | 'code'
  | 'board'
  | 'robber'
  | 'fog'
  | 'clock';

export interface Release {
  /** As in package.json when it was the newest. */
  version: string;
  /** The day it went live, as YYYY-MM-DD. */
  date: string;
  /** PROTOCOL_VERSION and RULES_VERSION then: phones play together only when both are the same. */
  protocol: number;
  rules: number;
  picture: NotePicture;
  /** The catalogue has the text under `<version>.<id>`, and the title under `<version>.title`. */
  notes: readonly { id: string; picture: NotePicture }[];
}

/** Every release, newest first. The first one is the app as it is built now (tests/ui/releases.test.ts). */
export const RELEASES = [
  {
    version: '0.14.0',
    date: '2027-01-02',
    protocol: 16,
    rules: 3,
    picture: 'island',
    notes: [
      { id: 'seas', picture: 'island' },
      { id: 'pirate', picture: 'robber' },
      { id: 'two', picture: 'colours' },
      { id: 'alone', picture: 'computer' },
      { id: 'book', picture: 'book' },
    ],
  },
  {
    version: '0.13.0',
    date: '2027-01-02',
    protocol: 15,
    rules: 3,
    picture: 'fog',
    notes: [
      { id: 'draw', picture: 'fog' },
      { id: 'rules', picture: 'board' },
      { id: 'old', picture: 'map' },
    ],
  },
  {
    version: '0.12.0',
    date: '2027-01-02',
    protocol: 14,
    rules: 3,
    picture: 'fog',
    notes: [
      { id: 'fog', picture: 'fog' },
      { id: 'maps', picture: 'map' },
      { id: 'daily', picture: 'island' },
      { id: 'robber', picture: 'robber' },
    ],
  },
  {
    version: '0.11.0',
    date: '2026-12-31',
    protocol: 13,
    rules: 3,
    picture: 'map',
    notes: [
      { id: 'shapes', picture: 'map' },
      { id: 'rich', picture: 'grain' },
      { id: 'tablet', picture: 'check' },
    ],
  },
  {
    version: '0.10.0',
    date: '2026-12-31',
    protocol: 13,
    rules: 3,
    picture: 'island',
    notes: [
      { id: 'island', picture: 'island' },
      { id: 'streaks', picture: 'laurel' },
      { id: 'play', picture: 'smile' },
    ],
  },
  {
    version: '0.9.3',
    date: '2026-12-31',
    protocol: 13,
    rules: 3,
    picture: 'code',
    notes: [
      { id: 'ways', picture: 'code' },
      { id: 'mobile', picture: 'check' },
      { id: 'advice', picture: 'list' },
    ],
  },
  {
    version: '0.9.2',
    date: '2026-12-30',
    protocol: 13,
    rules: 3,
    picture: 'code',
    notes: [
      { id: 'camera', picture: 'code' },
      { id: 'report', picture: 'list' },
      { id: 'waiting', picture: 'clock' },
    ],
  },
  {
    version: '0.9.1',
    date: '2026-12-30',
    protocol: 13,
    rules: 3,
    picture: 'check',
    notes: [
      { id: 'scan', picture: 'code' },
      { id: 'online', picture: 'back' },
      { id: 'screen', picture: 'clock' },
      { id: 'cards', picture: 'cards' },
    ],
  },
  {
    version: '0.9.0',
    date: '2026-12-28',
    protocol: 13,
    rules: 3,
    picture: 'badge-gold',
    notes: [
      { id: 'secret', picture: 'badge-gold' },
      { id: 'others', picture: 'smile' },
      { id: 'badges', picture: 'laurel' },
    ],
  },
  {
    version: '0.8.1',
    date: '2026-12-27',
    protocol: 13,
    rules: 3,
    picture: 'island',
    notes: [
      { id: 'numbers', picture: 'island' },
      { id: 'tiles', picture: 'tiles' },
      { id: 'switch', picture: 'check' },
    ],
  },
  {
    version: '0.8.0',
    date: '2026-12-27',
    protocol: 13,
    rules: 3,
    picture: 'upright',
    notes: [
      { id: 'room', picture: 'code' },
      { id: 'back', picture: 'back' },
      { id: 'free', picture: 'clock' },
      { id: 'near', picture: 'check' },
    ],
  },
  {
    version: '0.7.2',
    date: '2026-12-27',
    protocol: 13,
    rules: 3,
    picture: 'island',
    notes: [
      { id: 'apart', picture: 'island' },
      { id: 'robber', picture: 'robber' },
      { id: 'switch', picture: 'check' },
    ],
  },
  {
    version: '0.7.1',
    date: '2026-12-27',
    protocol: 12,
    rules: 3,
    picture: 'sound',
    notes: [
      { id: 'start', picture: 'sound' },
      { id: 'menu', picture: 'check' },
      { id: 'map', picture: 'map' },
    ],
  },
  {
    version: '0.7.0',
    date: '2026-12-27',
    protocol: 12,
    rules: 3,
    picture: 'smile',
    notes: [
      { id: 'send', picture: 'smile' },
      { id: 'badges', picture: 'badge-gold' },
      { id: 'when', picture: 'trophy' },
      { id: 'off', picture: 'check' },
    ],
  },
  {
    version: '0.6.0',
    date: '2026-12-27',
    protocol: 11,
    rules: 3,
    picture: 'bank',
    notes: [
      { id: 'bank', picture: 'bank' },
      { id: 'board', picture: 'flat' },
      { id: 'trading', picture: 'trade' },
      { id: 'moments', picture: 'star' },
      { id: 'time', picture: 'clock' },
      { id: 'notes', picture: 'scroll' },
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-27',
    protocol: 10,
    rules: 3,
    picture: 'badge-gold',
    notes: [
      { id: 'collect', picture: 'badge-gold' },
      { id: 'again', picture: 'laurel' },
      { id: 'show', picture: 'badge-stone' },
      { id: 'starlight', picture: 'badge-starlight' },
      { id: 'count', picture: 'check' },
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-25',
    protocol: 9,
    rules: 3,
    picture: 'computer',
    notes: [
      { id: 'computer', picture: 'computer' },
      { id: 'buy', picture: 'cards' },
      { id: 'route', picture: 'race' },
      { id: 'payout', picture: 'grain' },
      { id: 'log', picture: 'list' },
      { id: 'stats', picture: 'chart' },
    ],
  },
  {
    version: '0.3.0',
    date: '2026-12-24',
    protocol: 8,
    rules: 3,
    picture: 'replay',
    notes: [
      { id: 'replays', picture: 'replay' },
      { id: 'rulebook', picture: 'book' },
      { id: 'home', picture: 'tiles' },
      { id: 'cards', picture: 'knight' },
      { id: 'back', picture: 'back' },
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-23',
    protocol: 7,
    rules: 3,
    picture: 'colours',
    notes: [
      { id: 'colours', picture: 'colours' },
      { id: 'maps', picture: 'map' },
      { id: 'upright', picture: 'upright' },
      { id: 'resume', picture: 'trophy' },
      { id: 'sound', picture: 'sound' },
      { id: 'look', picture: 'island' },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-22',
    protocol: 4,
    rules: 1,
    picture: 'island',
    notes: [
      { id: 'pairing', picture: 'code' },
      { id: 'board', picture: 'board' },
      { id: 'trade', picture: 'trade' },
      { id: 'cards', picture: 'robber' },
      { id: 'clock', picture: 'clock' },
      { id: 'winner', picture: 'trophy' },
    ],
  },
] as const satisfies readonly Release[];

type ReleaseOf = (typeof RELEASES)[number];
/** Every text the list needs; the assignment below fails to compile when the catalogue lacks one. */
type NoteKey<R extends ReleaseOf = ReleaseOf> = R extends ReleaseOf
  ? `${R['version']}.${'title' | R['notes'][number]['id']}`
  : never;

export const noteKey = (version: string, id: string): AboutKey => {
  const key: NoteKey = `${version}.${id}` as NoteKey;
  return key;
};

/** Whether phones with the release before could not join this one, so that everybody had to update. */
export function everyoneUpdates(release: Release, before: Release | undefined): boolean {
  return (
    before !== undefined && (release.protocol !== before.protocol || release.rules !== before.rules)
  );
}
