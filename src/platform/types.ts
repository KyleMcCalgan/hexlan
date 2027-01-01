// Platform abstraction (docs/02-architecture/platform-abstraction.md). Only the capabilities
// needed so far; more are added with the milestone that needs them.

export type Unsubscribe = () => void;

export type PlatformKind = 'web-pwa' | 'web-browser' | 'android-capacitor';

/** Whether the app can start with no internet. */
export type OfflineReadiness = 'unsupported' | 'preparing' | 'ready';

export type InstallHint = 'ios-share-sheet' | 'already-installed' | 'not-applicable';

export type StorageEstimate = { usage: number; quota: number } | null;

export type ScanError = 'unsupported' | 'denied' | 'no_camera' | 'failed';

/** `paused`: the phone has taken the picture away, but the camera is still ours. */
export type CameraState = 'on' | 'paused' | 'off';

export interface QrScanHandle {
  stop(): void;
}

/** Camera QR scanning into a <video> element the caller owns. */
export interface QrScannerService {
  /** False when the browser has no camera API at all (use the text fallback). */
  readonly available: boolean;
  camera(): CameraState;
  /** Asks for the camera and reports each QR text it reads (repeats are possible). */
  start(
    video: HTMLVideoElement,
    onText: (text: string) => void,
  ): Promise<{ ok: true; stop: () => void } | { ok: false; error: ScanError }>;
  /**
   * Keeps a camera stream open until the returned function is called. Browsers put real local IP
   * addresses in ICE candidates only while capture is allowed ("pairing mode",
   * docs/04-networking/webrtc-architecture.md). Without a camera it does nothing.
   */
  hold(): Promise<() => void>;
}

/** Keeps the screen on while a game is running. */
export interface KeepAwakeService {
  readonly supported: boolean;
  /** The browser says yes and the screen goes off all the same: an installed app on an iPhone before iOS 18.4. */
  readonly broken: boolean;
  acquire(): Promise<boolean>;
  release(): void;
}

export type SoundName =
  | 'award'
  | 'badge'
  | 'badge-done'
  | 'badge-lantern'
  | 'badge-rise'
  | 'badge-road'
  | 'build'
  | 'card'
  | 'dice'
  | 'discard'
  | 'emote-badge'
  | 'emote-chest'
  | 'emote-cloud'
  | 'emote-coconut'
  | 'emote-crab'
  | 'emote-goat'
  | 'emote-kettle'
  | 'emote-tortoise'
  | 'gain'
  | 'offer'
  | 'robber'
  | 'thud'
  | 'seven'
  | 'start'
  | 'stop'
  | 'tap'
  | 'tick'
  | 'trade'
  | 'turn'
  | 'win';

/** Short sound effects. The volume is remembered on this device. */
export interface SoundService {
  /** From 0, silent, to 1, full. */
  volume(): number;
  /** Works at once, also on a sound that is playing. */
  setVolume(volume: number): void;
  /**
   * Never throws and never waits; silent until the first tap, as browsers demand. A `rate` of 2 is an octave higher
   * and half as long.
   */
  play(name: SoundName, delayMs?: number, rate?: number): void;
}

export type BoardChoice = 'flat' | '3d';

/** Which board the player likes to see. Remembered on this device. */
export interface BoardViewService {
  choice(): BoardChoice;
  setChoice(choice: BoardChoice): void;
}

/** Whether this phone shows emotes. Remembered on this device. */
export interface EmoteSetting {
  on(): boolean;
  setOn(on: boolean): void;
}

/** The rooms of online play (ADR-014). Remembered on this device. */
export interface RoomMemory {
  /** This device's own room: the code for others, and the key that keeps it. */
  readonly own: { readonly code: string; readonly key: string } | null;
  /** The session that was last hosted in it. */
  readonly hosted: string | null;
  /** The room of the last game joined online. */
  readonly joined: { readonly code: string; readonly sessionId: string } | null;
}

export interface RoomMemoryService {
  get(): RoomMemory;
  set(change: Partial<RoomMemory>): void;
}

export interface PlatformServices {
  readonly kind: PlatformKind;
  readonly offline: {
    /** Reports the current readiness and every later change. */
    onChange(cb: (state: OfflineReadiness) => void): Unsubscribe;
  };
  readonly storage: {
    /** True when the browser granted persistent storage. False when denied or unsupported. */
    requestPersistence(): Promise<boolean>;
    isPersisted(): Promise<boolean>;
    estimate(): Promise<StorageEstimate>;
  };
  readonly updates: {
    /** Fires when a newer build is installed and waiting. Never reloads by itself. */
    onUpdateAvailable(cb: () => void): Unsubscribe;
    /** Activates the waiting build and reloads. Call only when no game is running. */
    applyUpdate(): Promise<void>;
  };
  readonly install: {
    hint(): InstallHint;
  };
  readonly scanner: QrScannerService;
  readonly keepAwake: KeepAwakeService;
  readonly sound: SoundService;
  readonly boardView: BoardViewService;
  readonly emotes: EmoteSetting;
  readonly rooms: RoomMemoryService;
}
