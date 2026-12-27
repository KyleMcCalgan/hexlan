import { useEffect, useRef, useState } from 'react';
import { emotesEn } from '@/i18n';
import { EMOTE_IDS, type Emote } from '@/session';
import { BACK_LEVEL } from '@/stores';
import { BadgeMark } from '../badges/BadgesButton';
import { BadgeChoice } from '../badges/on-demand';
import { useBack } from '../hooks/use-back';
import { EmoteArt } from './EmoteArt';

/** Above the button at the foot of the upright screen, above the buttons at the right, or in the middle. */
export type PanelPlace = 'foot' | 'side' | 'middle';

/** The seven emotes and the way to the player's badges. One tap sends; a tap beside it closes it. */
export function EmotePanel({
  place,
  onSend,
  onClose,
}: {
  place: PanelPlace;
  onSend: (emote: Emote) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [badges, setBadges] = useState(false);
  const back = badges
    ? () => {
        setBadges(false);
      }
    : onClose;
  useBack(back, BACK_LEVEL.dialog);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (!dialog.open) dialog.showModal();
    dialog.focus();
    return () => {
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className="emote-panel"
      data-place={place}
      data-testid="emote-panel"
      aria-label={badges ? emotesEn.yours : emotesEn.title}
      onCancel={(event) => {
        event.preventDefault();
        back();
      }}
      onClose={() => {
        // As in Dialog.tsx: Chrome on Android closes it by itself at the second back press in a row.
        const dialog = ref.current;
        if (dialog === null || dialog.open) return;
        dialog.showModal();
        back();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      {badges ? (
        <BadgeChoice onBack={back} onSend={onSend} />
      ) : (
        <div className="emote-grid">
          {EMOTE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className="emote-cell"
              aria-label={emotesEn[id]}
              onClick={() => {
                onSend({ kind: 'emote', id });
              }}
            >
              <EmoteArt id={id} />
            </button>
          ))}
          <button
            type="button"
            className="emote-cell emote-badges"
            onClick={() => {
              setBadges(true);
            }}
          >
            <BadgeMark size={42} />
            {emotesEn.badges}
          </button>
        </div>
      )}
    </dialog>
  );
}
