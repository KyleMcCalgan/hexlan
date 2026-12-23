import { useState } from 'react';
import { t } from '@/i18n';
import { useReplayStore } from '@/stores';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { Bar, Toggle } from '../components/Options';

const LIMITS = [10, 25, 50, null] as const;
type Limit = (typeof LIMITS)[number];

/** Whether finished games are saved, and how many. Nothing is deleted without saying how much first. */
export function ReplaySettings({ onClose }: { onClose: () => void }) {
  const saving = useReplayStore((s) => s.saving);
  const limit = useReplayStore((s) => s.limit);
  const { setSaving, setLimit, tooMany } = useReplayStore.getState();
  /** A lower limit that waits for the player to agree to what it deletes. */
  const [asked, setAsked] = useState<Limit>(null);
  const n = asked === null ? 0 : tooMany(asked);
  const answer = (chosen: Limit) => {
    setAsked(null);
    // The buttons go away: the focus moves back to the choice.
    const value = String(chosen ?? 'all');
    document
      .querySelector<HTMLElement>(`[data-testid="replay-settings"] [value="${value}"]`)
      ?.focus();
  };
  return (
    <Dialog title={t('replays.settings')} onClose={onClose} testId="replay-settings">
      <Toggle
        label={t('replays.saving')}
        note={t('replays.savingNote')}
        checked={saving}
        states={[t('replays.off'), t('replays.on')]}
        onChange={setSaving}
      />
      <Bar
        label={t('replays.limit')}
        note={t('replays.limitNote')}
        value={String(asked ?? limit ?? 'all')}
        options={LIMITS.map((l) => ({
          value: String(l ?? 'all'),
          text: l === null ? t('replays.all') : String(l),
        }))}
        onChange={(value) => {
          const next = LIMITS.find((l) => String(l ?? 'all') === value) ?? null;
          if (next !== null && tooMany(next) > 0) setAsked(next);
          else {
            setAsked(null);
            void setLimit(next);
          }
        }}
      />
      {asked === null ? null : (
        <div className="menu-notice flex flex-col gap-2 text-center" data-testid="replay-lower">
          <p role="alert">{n === 1 ? t('replays.lowerOne') : t('replays.lower', { n })}</p>
          <Button
            variant="danger"
            onClick={() => {
              void setLimit(asked);
              answer(asked);
            }}
          >
            {n === 1 ? t('replays.lowerDoOne') : t('replays.lowerDo', { n })}
          </Button>
          <Button
            onClick={() => {
              answer(limit);
            }}
          >
            {limit === null ? t('replays.lowerCancelAll') : t('replays.lowerCancel', { n: limit })}
          </Button>
        </div>
      )}
    </Dialog>
  );
}
