import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { BACK_LEVEL, useFlightStore, useProfileStore, useSoundStore } from '@/stores';
import { FlightBadge } from '../badges/on-demand';
import { BackButton } from '../components/BackButton';
import { useBack } from '../hooks/use-back';
import { EndCard, type Run } from './EndCard';
import { StartPicture } from './StartPicture';
import { Flight, type Phase } from './flight';
import { f } from './text';
import { gradeOf, type WorldEvent } from './world';
import '../theme/flight.css';

/** The scarf of somebody who has not chosen a colour yet. */
const RED = '#e2502b';

/** The hidden game (D-123), over the whole screen. The sky takes every tap that no button takes. */
export function FlightGame({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<Phase | 'opening' | 'failed'>('opening');
  const [run, setRun] = useState<Run | null>(null);
  const flyer = useFlightStore((s) => s.flyer);
  const best = useFlightStore((s) => s.best);
  const choose = useFlightStore((s) => s.choose);
  const scarf = useProfileStore((s) => s.paint) ?? RED;
  const play = useSoundStore((s) => s.play);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const flight = useRef<Flight | null>(null);
  const again = useRef<HTMLButtonElement>(null);
  /** The best score when this run began. */
  const before = useRef(0);
  useBack(onClose, BACK_LEVEL.dialog);

  useEffect(() => {
    const element = dialog.current;
    if (element === null) return;
    if (!element.open) element.showModal();
    element.focus();
    return () => {
      element.close();
    };
  }, []);

  /** Points count when they are made: also when the run is left, or the phone closes the app while it waits. */
  const keepScore = () => {
    const score = flight.current?.score ?? 0;
    if (score > 0) useFlightStore.getState().landed(score);
  };
  const onPhase = useEffectEvent((next: Phase) => {
    if (next === 'paused' || next === 'turned') keepScore();
    setPhase(next);
  });
  const onEvent = useEffectEvent((event: WorldEvent, score: number) => {
    if (event === 'flap') play('tap');
    else if (event === 'point') play('tick');
    else if (event === 'grade') play('badge');
    else if (event === 'crash') {
      play('discard');
      if (flyer === 'sheep') play('emote-goat', 200);
      setRun({ score, before: before.current });
      keepScore();
    }
  });
  const fail = useEffectEvent(() => {
    keepScore();
    setPhase('failed');
  });
  const leave = useEffectEvent(keepScore);

  useEffect(() => {
    const element = canvas.current;
    if (element === null) return;
    let gone = false;
    Flight.open(element, {
      flyer: useFlightStore.getState().flyer,
      scarf: useProfileStore.getState().paint ?? RED,
      still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      onPhase: (next) => {
        onPhase(next);
      },
      onEvent: (event, score) => {
        onEvent(event, score);
      },
      onFail: () => {
        fail();
      },
    }).then(
      (opened) => {
        if (gone) {
          opened.close();
          return;
        }
        flight.current = opened;
        setPhase('ready');
      },
      () => {
        if (!gone) fail();
      },
    );
    return () => {
      gone = true;
      leave();
      flight.current?.close();
      flight.current = null;
    };
  }, []);

  const ready = phase !== 'opening';
  useEffect(() => {
    if (ready) flight.current?.wear({ flyer, scarf });
  }, [ready, flyer, scarf]);

  const tap = () => {
    if (phase === 'ready') {
      before.current = best;
      // The buttons go away now, and the keyboard has to stay with the game.
      dialog.current?.focus();
    }
    flight.current?.tap();
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.button === 0) tap();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    const onButton = event.target instanceof HTMLButtonElement;
    if (onButton && !event.repeat) return;
    event.preventDefault();
    if (event.repeat) return;
    if (phase !== 'down') tap();
    // The card does not answer in its first moment (EndCard).
    else if (again.current?.closest('[inert]') === null) again.current.click();
  };

  const waiting = phase === 'paused' || phase === 'turned';
  const grade = run === null ? 0 : gradeOf(run.score);
  const newGrade = run === null || grade <= gradeOf(run.before) ? 0 : grade;
  // Out of the place it was opened from: the name of the app has styles of its own for a ribbon.
  return createPortal(
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={f('title')}
      data-testid="flight"
      data-phase={phase}
      className="fl"
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        // Chrome on Android closes a dialog by itself at the second back press in a row, without asking.
        if (dialog.current?.open === false) onClose();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
      }}
    >
      <canvas ref={canvas} className="fl-sky" aria-hidden="true" onPointerDown={onPointerDown} />
      {phase === 'opening' || phase === 'ready' ? (
        <StartPicture flyer={flyer} scarf={scarf} best={best} ready={ready} onChoose={choose} />
      ) : null}
      {waiting ? (
        <p className="fl-chip fl-wait" role="status">
          {f(phase === 'paused' ? 'goOn' : 'turnBack')}
        </p>
      ) : null}
      {phase === 'failed' ? (
        <p className="fl-chip fl-wait" role="alert">
          {f('failed')}
        </p>
      ) : null}
      {phase === 'down' && run !== null ? (
        <EndCard
          run={run}
          badge={newGrade === 0 ? null : <FlightBadge grade={newGrade} flyer={flyer} />}
          again={again}
          onAgain={() => {
            before.current = best;
            dialog.current?.focus();
            flight.current?.again();
          }}
          onHome={onClose}
        />
      ) : null}
      {phase === 'flying' || phase === 'falling' || phase === 'down' ? null : (
        <BackButton onClick={onClose} />
      )}
    </dialog>,
    document.body,
  );
}
