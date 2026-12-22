import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import type { QrScannerService, ScanError } from './types';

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

function classify(error: unknown): ScanError {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no_camera';
  return 'failed';
}

export function createQrScanner(): QrScannerService {
  const available = typeof navigator !== 'undefined' && 'mediaDevices' in navigator;
  return {
    available,
    async hold() {
      if (!available) return () => undefined;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        return () => {
          stream.getTracks().forEach((track) => {
            track.stop();
          });
        };
      } catch {
        // Denied or no camera: pairing goes on, with the addresses the browser is willing to give.
        return () => undefined;
      }
    },
    async start(video, onText) {
      if (!available) return { ok: false, error: 'unsupported' };
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            // A dense code on another screen needs resolution to read.
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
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
        stream.getTracks().forEach((track) => {
          track.stop();
        });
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
          stream.getTracks().forEach((track) => {
            track.stop();
          });
          // A newer picture may already be in the same <video>.
          if (video.srcObject === stream) video.srcObject = null;
        },
      };
    },
  };
}
