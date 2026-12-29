import { fill, flightEn, type FlightKey } from '@/i18n';

/** A text of the hidden game. `{name}` markers take `params`. */
export function f(key: FlightKey, params: Record<string, string | number> = {}): string {
  return fill(flightEn[key], params);
}
