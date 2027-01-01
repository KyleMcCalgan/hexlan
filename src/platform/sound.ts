import type { SoundName, SoundService } from './types';

const NAMES: readonly SoundName[] = [
  'award',
  'badge',
  'badge-done',
  'badge-lantern',
  'badge-rise',
  'badge-road',
  'build',
  'card',
  'dice',
  'discard',
  'emote-badge',
  'emote-chest',
  'emote-cloud',
  'emote-coconut',
  'emote-crab',
  'emote-goat',
  'emote-kettle',
  'emote-tortoise',
  'gain',
  'offer',
  'robber',
  'thud',
  'seven',
  'start',
  'stop',
  'tap',
  'tick',
  'trade',
  'turn',
  'win',
];
const KEY = 'hexlan.volume';
/** The on and off switch of earlier versions: a phone that had sound off stays silent. */
const OLD_KEY = 'hexlan.sound';
/** A sound that is not ready this long after its moment is left out: late, it would only confuse. */
const TOO_LATE_MS = 300;
/** Encoding puts a few hundredths of a second of silence in front. */
const SILENCE = 0.003;

const inRange = (volume: number): number => Math.min(1, Math.max(0, volume));

/** `localStorage` can be missing or refuse. Then the choice only lasts until the app closes. */
function remembered(): number {
  try {
    const stored = localStorage.getItem(KEY);
    // `Number` reads a blank string as 0, which would silence the phone over nothing.
    if (stored !== null && stored.trim() !== '' && Number.isFinite(Number(stored)))
      return inRange(Number(stored));
    return localStorage.getItem(OLD_KEY) === 'off' ? 0 : 1;
  } catch {
    return 1;
  }
}

function startOf(buffer: AudioBuffer): number {
  const at = buffer.getChannelData(0).findIndex((x) => Math.abs(x) > SILENCE);
  return Math.max(0, at) / buffer.sampleRate;
}

/** The sound effects through Web Audio. Anything that goes wrong means silence, never an error. */
export function createSound(): SoundService {
  let volume = remembered();
  let context: AudioContext | null = null;
  /** Every sound passes through this one node. */
  let master: GainNode | null = null;
  // Squared, because ears do not hear evenly: so the middle of the slider sounds about half as loud.
  const gain = () => volume * volume;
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
  const wake = (): { ctx: AudioContext; out: GainNode } | null => {
    try {
      if (context === null || master === null) {
        const ctx = new AudioContext();
        const out = ctx.createGain();
        out.gain.value = gain();
        out.connect(ctx.destination);
        context = ctx;
        master = out;
        for (const name of NAMES) ready.set(name, load(ctx, name));
      }
      // iPhones stop it after a call or a while in the background.
      if (context.state !== 'running') void context.resume().catch(() => undefined);
      return { ctx: context, out: master };
    } catch {
      return null;
    }
  };

  return {
    volume: () => volume,
    setVolume(next) {
      if (!Number.isFinite(next)) return;
      volume = inRange(next);
      if (master !== null) master.gain.value = gain();
      try {
        localStorage.setItem(KEY, String(volume));
      } catch {
        // Not remembered; see above.
      }
    },
    play(name, delayMs = 0, rate = 1) {
      if (volume === 0) return;
      const audio = wake();
      if (audio === null) return;
      const { ctx, out } = audio;
      const due = performance.now() + delayMs;
      void ready.get(name)?.then((sound) => {
        const wait = due - performance.now();
        // Turned all the way down while it was loading: nothing starts.
        if (sound === null || volume === 0 || wait < -TOO_LATE_MS || ctx.state === 'closed') return;
        const source = ctx.createBufferSource();
        source.buffer = sound.buffer;
        if (rate !== 1) source.playbackRate.value = rate;
        source.connect(out);
        source.start(ctx.currentTime + Math.max(0, wait) / 1000, sound.start);
      });
    },
  };
}
