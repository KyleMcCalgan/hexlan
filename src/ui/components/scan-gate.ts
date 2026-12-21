/**
 * A camera reads the same code many times a second. Accepting the first read would take any
 * misread or any passing QR code, so a code is only trusted once it has been read the same way this
 * many times in a row.
 */
export const STABLE_READS = 3;

export interface ScanSeen {
  text: string;
  count: number;
}

/** The streak after one more read: it grows while the text stays the same and restarts when it changes. */
export function nextSeen(prev: ScanSeen | null, text: string): ScanSeen {
  return prev?.text === text ? { text, count: prev.count + 1 } : { text, count: 1 };
}

export function isStable(seen: ScanSeen): boolean {
  return seen.count >= STABLE_READS;
}
