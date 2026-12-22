import type { SoundName, SoundService } from './types';

const NAMES: readonly SoundName[] = [
  'award',
  'build',
  'card',
  'dice',
  'discard',
  'gain',
  'offer',
  'robber',
  'seven',
  'stop',
  'tap',
  'trade',
  'turn',
  'win',
];
const KEY = 'hexlan.sound';
/** A sound that is not ready this long after its moment is left out: late, it would only confuse. */
const TOO_LATE_MS = 300;
/** Encoding puts a few hundredths of a second of silence in front. */
const SILENCE = 0.003;

/** `localStorage` can be missing or refuse. Then the choice only lasts until the app closes. */
function remembered(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

function startOf(buffer: AudioBuffer): number {
  const at = buffer.getChannelData(0).findIndex((x) => Math.abs(x) > SILENCE);
  return Math.max(0, at) / buffer.sampleRate;
}

/** The sound effects through Web Audio. Anything that goes wrong means silence, never an error. */
export function createSound(): SoundService {
  let on = remembered();
  let context: AudioContext | null = null;
  const ready = new Map<SoundName, Promise<{ buffer: AudioBuffer; start: number } | null>>();

  const load = async (ctx: AudioContext, name: SoundName) => {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}sounds/${name}.mp3`);
      if (!response.ok) return null;
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      return { buffer, start: startOf(buffer) };
    } catch {
      return null;
    }
  };

  /** The browser lets sound start only from a tap, so the first tap gets everything ready. */
  const wake = (): AudioContext | null => {
    try {
      if (context === null) {
        const ctx = new AudioContext();
        context = ctx;
        for (const name of NAMES) ready.set(name, load(ctx, name));
      }
      // iPhones stop it after a call or a while in the background.
      if (context.state !== 'running') void context.resume().catch(() => undefined);
      return context;
    } catch {
      return null;
    }
  };

  return {
    enabled: () => on,
    setEnabled(next) {
      on = next;
      try {
        localStorage.setItem(KEY, next ? 'on' : 'off');
      } catch {
        // Not remembered; see above.
      }
    },
    play(name, delayMs = 0) {
      if (!on) return;
      const ctx = wake();
      if (ctx === null) return;
      const due = performance.now() + delayMs;
      void ready.get(name)?.then((sound) => {
        const wait = due - performance.now();
        if (sound === null || wait < -TOO_LATE_MS || ctx.state === 'closed') return;
        const source = ctx.createBufferSource();
        source.buffer = sound.buffer;
        source.connect(ctx.destination);
        source.start(ctx.currentTime + Math.max(0, wait) / 1000, sound.start);
      });
    },
  };
}
