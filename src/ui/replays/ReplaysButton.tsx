import { t } from '@/i18n';
import { useReplayStore, useScreenStore } from '@/stores';
import { Art } from '../art';

/** The way from Home to the finished games that can be watched again. */
export function ReplaysButton() {
  const navigate = useScreenStore((s) => s.navigate);
  const n = useReplayStore((s) => s.games.length);
  return (
    <button
      type="button"
      className="card-row tally-button"
      onClick={() => {
        navigate('replays');
      }}
    >
      <Art name="replay" size={34} />
      <span className="flex min-w-0 grow flex-col text-left">
        <span className="text-lg font-extrabold">{t('replays.title')}</span>
        <span className="text-sm text-ink-700">
          {n === 0 ? t('replays.none') : n === 1 ? t('replays.one') : t('replays.count', { n })}
        </span>
      </span>
      <Art name="chevron" size={18} />
    </button>
  );
}
