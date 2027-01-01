import type { ReactNode } from 'react';
import { Art, type ArtName } from '../art';
import { OpponentPortrait } from '../art/Opponent';
import { SmallBadge } from '../badges/art/SmallBadge';
import type { NotePicture } from './releases';

/** Pictures that only the release notes need, on the 48 x 48 grid of src/ui/art. All original. */
function Own({ children, size }: { children: ReactNode; size: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      {children}
    </svg>
  );
}

const HOUSE = 'M0 0V-12L9.500 -21L19 -12V0z';
/** Three tiles that touch, around the middle of the picture. */
const TILES = [
  ['M24 1L35 7.500V20L24 26.500L13 20V7.500z', '#f0b429'],
  ['M13 20L24 26.500V39.500L13 46L2 39.500V26.500z', '#5fa53a'],
  ['M35 20L46 26.500V39.500L35 46L24 39.500V26.500z', '#c9633a'],
] as const;

const OWN = {
  smile: (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path
        d="M24 5C37 5 45 12.5 45 23S37 41 24 41C21.500 41 19 40.700 17 40L7.500 45L9.500 35.500C5.500 32.500 3 28 3 23C3 12.500 11 5 24 5z"
        fill="#fffaf0"
        stroke="#14716f"
        strokeWidth="3"
      />
      <circle cx="17" cy="20" r="3.200" fill="#07343a" />
      <circle cx="31" cy="20" r="3.200" fill="#07343a" />
      <path d="M14.500 28Q24 37 33.500 28" fill="none" stroke="#07343a" strokeWidth="3.400" />
    </g>
  ),
  flat: (
    <g strokeLinejoin="round" stroke="#fffaf0" strokeWidth="2">
      {TILES.map(([d, fill]) => (
        <path key={d} d={d} fill={fill} />
      ))}
      <circle cx="24" cy="14.500" r="3" fill="#fffaf0" stroke="none" />
    </g>
  ),
  board: (
    <g strokeLinejoin="round" stroke="#00000055" strokeWidth="0.8">
      <path d="M4 25V33L24 45L44 33V25L24 37z" fill="#c9a25c" />
      <path d="M24 13L44 25L24 37L4 25z" fill="#f1dca2" />
      <path d="M24 16L39 25L24 34L9 25z" fill="#5fa53a" />
      <path d="M13 26L22 6L33 26L23 31z" fill="#8b6f62" />
      <path d="M22 6L33 26L23 31z" fill="#6a5249" />
      <path d="M18.500 14L22 6L26 13L22.500 16z" fill="#fffaf0" stroke="none" />
    </g>
  ),
  map: (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path
        d="M4 10L17 5L31 10L44 5V38L31 43L17 38L4 43z"
        fill="#fbe6b8"
        stroke="#8a5a2a"
        strokeWidth="1.8"
      />
      <path d="M17 5V38M31 10V43" stroke="#d6b67c" strokeWidth="1.6" />
      <path
        d="M12 22L19 15L28 17L35 14L38 24L31 33L20 31z"
        fill="#5fa53a"
        stroke="#2f7a34"
        strokeWidth="1.6"
      />
      <path d="M22 24L38 40" stroke="#6b3d17" strokeWidth="6" />
      <path d="M22 24L38 40" stroke="#fbc02a" strokeWidth="3.400" />
      <path d="M18.500 20.500L24 22.500L20.500 26z" fill="#1f2a33" />
    </g>
  ),
  colours: (
    <g stroke="#1f2a33" strokeWidth="1.6" strokeLinejoin="round">
      <path d={HOUSE} transform="translate(14.500 23)" fill="#f2ae22" />
      <path d={HOUSE} transform="translate(3 46)" fill="#8a4fd0" />
      <path d={HOUSE} transform="translate(26 46)" fill="#17a398" />
    </g>
  ),
  upright: (
    <g strokeLinejoin="round" stroke="#07343a" strokeWidth="2.4">
      <rect x="18" y="24" width="27" height="17" rx="3.500" fill="#dcc096" />
      <rect x="6" y="5" width="21" height="36" rx="4" fill="#07343a" />
      <rect x="9" y="9" width="15" height="28" rx="1.500" fill="#2b8fdb" stroke="none" />
      <path d="M16.500 15L22 18.200V25L16.500 28.200L11 25V18.200z" fill="#8fb24a" stroke="none" />
      <path
        d="M33 8Q41 9 41 18M37 15L41 19L45 15"
        fill="none"
        stroke="#14716f"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  ),
  chart: (
    <g stroke="#00000055" strokeWidth="1" strokeLinejoin="round">
      <path d="M7 26H15V41H7z" fill="#2f62d8" />
      <path d="M20 9H28V41H20z" fill="#fbc02a" />
      <path d="M33 18H41V41H33z" fill="#e2502b" />
      <path d="M4 42H44" stroke="#5a6771" strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  code: (
    <g fill="#1f2a33">
      <rect
        x="4"
        y="4"
        width="40"
        height="40"
        rx="5"
        fill="#fff"
        stroke="#14716f"
        strokeWidth="3"
      />
      <path d="M10 10H21V21H10zM27 10H38V21H27zM10 27H21V38H10z" />
      <path d="M13 13H18V18H13zM30 13H35V18H30zM13 30H18V35H13z" fill="#fff" />
      <path d="M27 27H31V31H27zM34 27H38V31H34zM30.500 31H34.500V35H30.500zM27 34.500H31V38.500H27zM34 34.500H38V38.500H34z" />
    </g>
  ),
  fog: (
    <g strokeLinejoin="round">
      <path
        d="M24 4L41 13.500V33L24 43L7 33V13.500z"
        fill="#7fae57"
        stroke="#07343a"
        strokeWidth="2.4"
      />
      <path
        d="M11 38Q3 37 4 30Q5 24 11 24Q13 16 21 17Q29 13 33 21Q43 20 44 29Q45 37 37 38z"
        fill="#e6eef2"
        stroke="#07343a"
        strokeWidth="2.4"
      />
      <path
        d="M13 31Q18 27 23 31M27 28Q32 25 36 29"
        fill="none"
        stroke="#a9bcc6"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  ),
  island: (
    <g>
      <circle cx="24" cy="24" r="21" fill="#9ec7e2" />
      <path d="M8 31Q12 23 17 23L24 9L31 21Q38 23 40 31z" fill="#3f7335" />
      <path d="M24 9L29 17.500L26 16.500L23.500 19L21.500 16.500L19 19z" fill="#f6eed8" />
      <path d="M8 31Q24 27 40 31L38 33H10z" fill="#f1dca2" />
      <path d="M4.300 32H43.700A21 21 0 0 1 4.300 32z" fill="#1a5ea8" />
      <path
        d="M15 37Q19 35 23 37T32 36.500"
        fill="none"
        stroke="#f6eed8"
        strokeWidth="1.800"
        strokeLinecap="round"
      />
      <circle cx="24" cy="24" r="21" fill="none" stroke="#1268b8" strokeWidth="2" />
    </g>
  ),
} as const;

/** The pictures the interface has already, by the name they have in the notes. */
const ART: Partial<Record<NotePicture, ArtName>> = {
  bank: 'sacks',
  back: 'chevron',
  sound: 'soundOn',
};

const BADGES = {
  'badge-gold': ['island-maker', 3],
  'badge-stone': ['four-sheep', 2],
  'badge-starlight': ['king-of-the-hill', 4],
} as const;

const has = <T extends object>(set: T, key: PropertyKey): key is keyof T => key in set;

/** The picture beside a line of the release notes. Only a picture: the words beside it say everything. */
export function NotePictureOf({ name, size }: { name: NotePicture; size: number }) {
  if (has(OWN, name)) return <Own size={size}>{OWN[name]}</Own>;
  if (has(BADGES, name)) {
    const [id, grade] = BADGES[name];
    return <SmallBadge id={id} grade={grade} size={size * 0.92} label={null} />;
  }
  if (name === 'computer') return <OpponentPortrait level="relaxed" size={size} />;
  return (
    <Art
      name={ART[name] ?? (name as ArtName)}
      size={size}
      className={name === 'back' ? '-scale-x-100' : ''}
    />
  );
}
