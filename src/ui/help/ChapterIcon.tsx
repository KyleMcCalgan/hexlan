import { Art } from '../art';
import { CHAPTER_ART, type ChapterId } from './chapters';

const LINES: Partial<Record<ChapterId, string>> = {
  computer: 'M10 16h28v24H10zM24 16V8M18 26v3M30 26v3M19 35h10',
  connect: 'M8 10h11v28H8zM29 10h11v28H29zM12.5 33h2M33.5 33h2M22 20l4 4-4 4',
  trouble: 'M24 7L43 40H5zM24 19v10M24 34v.5',
  hosting: 'M6 15h32v19H6zM42 21v7M13 21v7M20 21v7M27 21v7',
  install: 'M24 7v22M15 21l9 9 9-9M8 33v7h32v-7',
};

/** The picture beside the name of a chapter. */
export function ChapterIcon({ id, size }: { id: ChapterId; size: number }) {
  const art = CHAPTER_ART[id];
  if (art !== null) return <Art name={art} size={size} />;
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <path
        d={LINES[id]}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
