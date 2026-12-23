import type { ReactNode, RefObject } from 'react';
import { t } from '@/i18n';

// The buttons and the bar that move through a replay.

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
    <path d={d} fill="currentColor" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);
const ICONS = {
  turnBack: icon('M4 5h2v14H4zM13 6v12l-6-6zM20 6v12l-6-6z'),
  moveBack: icon('M17 5v14L6 12z'),
  play: icon('M7 4l13 8-13 8z'),
  pause: icon('M6 5h4v14H6zM14 5h4v14h-4z'),
  again: icon('M12 4a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5v3l6-4.5L12 1z'),
  moveOn: icon('M7 5v14l11-7z'),
  turnOn: icon('M18 5h2v14h-2zM11 6v12l6-6zM4 6v12l6-6z'),
};

/** A picture of the board it changes to: flat or with depth. */
export const FLAT_ICON = icon('M12 3l8 4.5v9L12 21l-8-4.5v-9z');
export const DEEP_ICON = (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
    <path
      d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);

export function RoundButton({
  label,
  className = '',
  off = false,
  onClick,
  buttonRef,
  children,
}: {
  label: string;
  className?: string;
  /** Nothing to do here: it looks unavailable but keeps the focus. */
  off?: boolean;
  onClick: () => void;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className={`btn btn-round watch-button ${className}`}
      aria-label={label}
      aria-disabled={off || undefined}
      data-board-avoid=""
      onClick={off ? undefined : onClick}
    >
      {children}
    </button>
  );
}

export interface TransportProps {
  position: number;
  end: number;
  playing: boolean;
  speed: number;
  playRef: RefObject<HTMLButtonElement | null>;
  onTurnBack: () => void;
  onMoveBack: () => void;
  onPlay: () => void;
  onMoveOn: () => void;
  onTurnOn: () => void;
  onSpeed: () => void;
}

export function Transport(p: TransportProps) {
  const atStart = p.position === 0;
  const atEnd = p.position === p.end;
  const [label, picture] = p.playing
    ? [t('replay.pause'), ICONS.pause]
    : atEnd
      ? [t('replay.again'), ICONS.again]
      : [t('replay.play'), ICONS.play];
  return (
    <>
      <RoundButton label={t('replay.turnBack')} off={atStart} onClick={p.onTurnBack}>
        {ICONS.turnBack}
      </RoundButton>
      <RoundButton label={t('replay.moveBack')} off={atStart} onClick={p.onMoveBack}>
        {ICONS.moveBack}
      </RoundButton>
      <RoundButton label={label} className="btn-primary" buttonRef={p.playRef} onClick={p.onPlay}>
        {picture}
      </RoundButton>
      <RoundButton label={t('replay.moveOn')} off={atEnd} onClick={p.onMoveOn}>
        {ICONS.moveOn}
      </RoundButton>
      <RoundButton label={t('replay.turnOn')} off={atEnd} onClick={p.onTurnOn}>
        {ICONS.turnOn}
      </RoundButton>
      <RoundButton
        label={t('replay.speed', { n: p.speed })}
        className="watch-speed"
        onClick={p.onSpeed}
      >
        {`${p.speed}×`}
      </RoundButton>
    </>
  );
}
