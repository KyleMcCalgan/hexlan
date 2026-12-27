import { useEffect, useEffectEvent, useId, useRef, useState, type CSSProperties } from 'react';
import { BACK_LEVEL } from '@/stores';
import { useBack } from '../../hooks/use-back';
import { BadgeArt, PlayedBadge } from './BadgeArt';
import { NightRoad } from './NightRoad';
import { SIX, upTo } from './geometry';
import { ROADS, nightFor } from './night-layout';
import { TIMES } from './times';
import type { BadgePick } from './types';
import { useUid } from './use-uid';

export type StarlightStep = 'road' | 'rise' | 'lantern' | 'done';

export interface StarlightSceneProps {
  badge: BadgePick;
  /** The badge's name, on the ribbon. */
  title: string;
  /** One line under it. */
  line: string;
  /** Other badges of the same game, smaller. */
  beside: readonly BadgePick[];
  /** Called when the player taps after everything has been shown. */
  onDone: () => void;
  /** For the sounds. `n` is the road, 0 to 14, or the lantern, 0 to 5. After a skip only `done` comes. */
  onStep?: ((step: StarlightStep, n?: number) => void) | undefined;
  /** What a tap does, on the button at the bottom. */
  skipLabel: string;
}

/** A plank is not like the one before, and every lantern is a note higher. */
const NOTES = [1, 1.122, 1.335, 1.498, 1.682, 2];
export function stepRate(step: StarlightStep, n = 0): number {
  if (step === 'lantern') return NOTES[n] ?? 1;
  return step === 'road' ? 0.94 + (n % 3) * 0.07 : 1;
}

const screen = () => ({ w: window.innerWidth, h: window.innerHeight });
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Night falls, a road is laid, and the badge rises over it. A tap shows all of it at once, the next one goes on. */
export function StarlightScene(props: StarlightSceneProps) {
  const { badge, title, line, beside, skipLabel } = props;
  const [size, setSize] = useState(screen);
  const [ended, setEnded] = useState(calm);
  const ref = useRef<HTMLDialogElement>(null);
  const sounded = useRef(false);
  const uid = useUid();
  const words = useId();

  const step = useEffectEvent((what: StarlightStep, n?: number) => {
    if (what === 'done') sounded.current = true;
    props.onStep?.(what, n);
  });
  const onward = () => {
    if (ended) {
      props.onDone();
      return;
    }
    setEnded(true);
    if (sounded.current) return;
    sounded.current = true;
    props.onStep?.('done');
  };
  useBack(onward, BACK_LEVEL.dialog);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (!dialog.open) dialog.showModal();
    dialog.focus();
    const resized = () => {
      setSize(screen());
    };
    window.addEventListener('resize', resized);
    return () => {
      window.removeEventListener('resize', resized);
      dialog.close();
    };
  }, []);

  useEffect(() => {
    if (ended) {
      if (sounded.current) return;
      // Nothing moves on this phone, but the badge still has its chord.
      const timer = window.setTimeout(() => {
        step('done');
      }, 0);
      return () => {
        window.clearTimeout(timer);
      };
    }
    const timers: number[] = [];
    const at = (seconds: number, run: () => void) => {
      timers.push(window.setTimeout(run, seconds * 1000));
    };
    for (const i of upTo(ROADS))
      at(TIMES.road + i * TIMES.eachRoad, () => {
        step('road', i);
      });
    at(TIMES.rise, () => {
      step('rise');
    });
    for (const i of SIX)
      at(TIMES.lanterns + i * TIMES.eachLantern, () => {
        step('lantern', i);
      });
    at(TIMES.done, () => {
      step('done');
    });
    at(TIMES.end, () => {
      setEnded(true);
    });
    return () => {
      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, [ended]);

  const night = nightFor(size.w, size.h, beside.length);
  const half = Math.ceil(beside.length / 2);
  const groups = night.wide ? [beside.slice(0, half), beside.slice(half)] : [beside];
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-labelledby={`${words}t`}
      aria-describedby={`${words}l`}
      data-testid="starlight"
      data-ended={ended}
      className={`ba-scene ${night.wide ? 'ba-wide' : 'ba-tall'} ${ended ? 'ba-end' : ''}`}
      onClick={onward}
      onKeyDown={(event) => {
        // On the button, Enter already is a click.
        if (event.key === 'Enter' && event.target === ref.current) onward();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onward();
      }}
      onClose={() => {
        // Chrome on Android closes a dialog by itself at the second back press in a row, without asking.
        const dialog = ref.current;
        if (dialog === null || dialog.open) return;
        dialog.showModal();
        onward();
      }}
    >
      <NightRoad {...size} night={night} uid={uid} rides={!ended} />
      <div className="ba-front" style={{ paddingTop: night.top }}>
        <div className="ba-big ba-late ba-rise" style={late(TIMES.rise)}>
          <PlayedBadge {...badge} size={night.badge} label={null} bare story={TIMES.story} />
        </div>
        <h2 id={`${words}t`} className="ba-title ba-late ba-unroll" style={late(TIMES.done)}>
          {title}
        </h2>
        <p id={`${words}l`} className="ba-line ba-late ba-fade" style={late(TIMES.done + 0.25)}>
          {line}
        </p>
        {groups.map((group, side) => (
          <div key={side} className="ba-beside">
            {group.map((other, i) => (
              <div
                key={other.id}
                className="ba-late ba-toss"
                style={late(TIMES.done + 0.35 + (side * half + i) * 0.12)}
              >
                <BadgeArt {...other} size={night.small} label={null} bare />
              </div>
            ))}
          </div>
        ))}
      </div>
      <button type="button" className="ba-skip">
        {skipLabel}
      </button>
    </dialog>
  );
}

const late = (seconds: number): CSSProperties => ({ ['--d' as string]: `${seconds}s` });
