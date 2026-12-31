import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import type { CameraState, QrScannerService, ScanError } from './types';

/**
 * Camera QR scanning. Uses the browser's own BarcodeDetector when it supports QR codes, otherwise
 * the `barcode-detector` ponyfill with the zxing WASM that ships in our bundle (no CDN, ever:
 * AGENTS.md rule 4). The camera view is shown in a <video> the caller owns.
 *
 * NOTHING in this file has been run on a phone (AGENTS.md rule 2).
 */

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

const SCAN_INTERVAL_MS = 200;

async function createDetector(): Promise<Detector> {
  const native = (window as unknown as { BarcodeDetector?: new (o: object) => Detector })
    .BarcodeDetector;
  if (native !== undefined) {
    try {
      return new native({ formats: ['qr_code'] });
    } catch {
      // Fall through to the ponyfill.
    }
  }
  const lib = await import('barcode-detector/ponyfill');
  lib.prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) =>
        path.endsWith('.wasm') ? wasmUrl : prefix + path,
    },
    fireImmediately: false,
  });
  return new lib.BarcodeDetector({ formats: ['qr_code'] });
}

/**
 * One camera stream for everybody who needs it: an iPhone silences the first one when a page opens a second. It is
 * on until the last user lets go.
 */
function sharedCamera() {
  let current: { stream: Promise<MediaStream>; users: number } | null = null;
  let live: MediaStream | null = null;
  const on = () => live?.getTracks().some((track) => track.readyState === 'live') === true;
  return {
    state: (): CameraState =>
      !on() ? 'off' : live?.getTracks().some((track) => track.muted) === true ? 'paused' : 'on',
    async take(): Promise<{ stream: MediaStream; release: () => void }> {
      // The phone has ended it, for example after a call.
      if (live !== null && !on()) current = live = null;
      current ??= {
        users: 0,
        stream: navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            // A dense code on another screen needs resolution to read.
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        }),
      };
      const mine = current;
      mine.users += 1;
      let released = false;
      try {
        const stream = await mine.stream;
        if (current === mine) live = stream;
        return {
          stream,
          release: () => {
            if (released) return;
            released = true;
            mine.users -= 1;
            if (mine.users > 0) return;
            stream.getTracks().forEach((track) => {
              track.stop();
            });
            if (current === mine) current = live = null;
          },
        };
      } catch (error) {
        if (current === mine) current = null;
        throw error;
      }
    },
  };
}

function classify(error: unknown): ScanError {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no_camera';
  return 'failed';
}

export function createQrScanner(): QrScannerService {
  const available = typeof navigator !== 'undefined' && 'mediaDevices' in navigator;
  const camera = sharedCamera();
  return {
    available,
    camera: camera.state,
    async hold() {
      if (!available) return () => undefined;
      try {
        return (await camera.take()).release;
      } catch {
        // Denied or no camera: pairing goes on, with the addresses the browser is willing to give.
        return () => undefined;
      }
    },
    async start(video, onText) {
      if (!available) return { ok: false, error: 'unsupported' };
      let stream: MediaStream;
      let release: () => void;
      try {
        ({ stream, release } = await camera.take());
      } catch (error) {
        return { ok: false, error: classify(error) };
      }
      let detector: Detector;
      try {
        detector = await createDetector();
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.muted = true;
        await video.play();
      } catch {
        release();
        return { ok: false, error: 'failed' };
      }
      let stopped = false;
      let busy = false;
      const timer = window.setInterval(() => {
        if (stopped || busy || video.readyState < 2) return;
        busy = true;
        detector
          .detect(video)
          .then((found) => {
            const hit = found.find((f) => f.rawValue !== '');
            if (hit !== undefined && !stopped) onText(hit.rawValue);
          })
          .catch(() => undefined)
          .finally(() => {
            busy = false;
          });
      }, SCAN_INTERVAL_MS);
      return {
        ok: true,
        stop() {
          if (stopped) return;
          stopped = true;
          window.clearInterval(timer);
          release();
          // A newer picture may already be in the same <video>.
          if (video.srcObject === stream) video.srcObject = null;
        },
      };
    },
  };
}
