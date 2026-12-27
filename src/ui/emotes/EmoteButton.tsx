import { useState } from 'react';
import { t } from '@/i18n';
import { EMOTE_GAP_MS } from '@/session';
import type { PanelPlace } from './EmotePanel';
import { EmotePanel } from './on-demand';
import type { Emotes } from './use-emotes';

/** How long until the next one, as a ring that runs out. */
function Wait({ since }: { since: number }) {
  // The button comes and goes with the windows: the ring goes on where it was.
  const [gone] = useState(() => performance.now() - since);
  return (
    <svg className="emote-wait" viewBox="-29 -29 58 58" aria-hidden="true" data-testid="emote-wait">
      <circle
        r="26.5"
        pathLength="100"
        style={{ animationDuration: `${EMOTE_GAP_MS}ms`, animationDelay: `${-gone}ms` }}
      />
    </svg>
  );
}

/** The smiling button in the free corner of the sea, and the panel it opens (D-117). */
export function EmoteButton({
  emotes,
  place,
  hidden = false,
}: {
  emotes: Emotes;
  place: PanelPlace;
  /** Something else is open. The button keeps its place, so that the board does not move. */
  hidden?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (hidden && open) setOpen(false);
  if (!emotes.on) return null;
  const { sentAt } = emotes;
  const close = () => {
    setOpen(false);
  };
  return (
    <div className="emote-spot" data-place={place} data-hidden={hidden}>
      <button
        type="button"
        className="btn btn-round"
        aria-label={t('emotes.title')}
        aria-haspopup="dialog"
        aria-disabled={sentAt !== null || undefined}
        data-emote-button=""
        data-board-avoid=""
        onClick={() => {
          if (sentAt === null) setOpen(true);
        }}
      >
        <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true">
          <path
            d="M15 3C23 3 28 7.5 28 14S23 25 15 25C13.5 25 12 24.8 10.8 24.5L5 28L6 22C3.5 20 2 17.3 2 14C2 7.5 7 3 15 3z"
            fill="#fffaf0"
          />
          <circle cx="10.5" cy="12" r="2.2" fill="#07343a" />
          <circle cx="19.5" cy="12" r="2.2" fill="#07343a" />
          <path
            d="M9 17Q15 22.5 21 17"
            fill="none"
            stroke="#07343a"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {sentAt === null ? null : <Wait key={sentAt} since={sentAt} />}
      {open ? (
        <EmotePanel
          place={place}
          onClose={close}
          onSend={(emote) => {
            close();
            emotes.send(emote);
          }}
        />
      ) : null}
    </div>
  );
}

/** On or off, as one of the buttons of a menu. */
export function EmoteSwitch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="btn emote-switch"
      onClick={() => {
        onChange(!on);
      }}
    >
      <span className="min-w-0 grow truncate text-left">{label}</span>
      <i aria-hidden="true" />
    </button>
  );
}
