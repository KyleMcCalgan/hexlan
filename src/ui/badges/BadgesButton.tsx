import { t } from '@/i18n';
import { useScreenStore } from '@/stores';
import { Art } from '../art';

/** The way to the badges, between the leaderboard and the rulebook. The real pictures come with their page. */
export function BadgesButton() {
  const navigate = useScreenStore((s) => s.navigate);
  return (
    <button
      type="button"
      className="card-row tally-button"
      data-testid="badges-button"
      onClick={() => {
        navigate('badges');
      }}
    >
      <BadgeMark />
      <span className="flex min-w-0 grow flex-col text-left">
        <span className="tally-name">{t('badges.title')}</span>
      </span>
      <Art name="chevron" size={18} />
    </button>
  );
}

/** A small island tile in a golden frame. */
export function BadgeMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      viewBox="-24 -26 48 52"
      width={size}
      height={(size * 52) / 48}
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M0-23L20-11.500V11.500L0 23-20 11.500V-11.500z"
        fill="#fbc02a"
        stroke="#7a4a00"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M0-16L14-8V8L0 16-14 8V-8z" fill="#8fd0ee" />
      <path d="M-14 4Q0-3 14 4V8L0 16-14 8z" fill="#5fa53a" />
      <path d="M-9 6L-1-9 3-3 5-6 11 6z" fill="#6a5249" />
      <path d="M-4-3L-1-9 3-3 1-1-1-3z" fill="#fffaf0" />
    </svg>
  );
}
