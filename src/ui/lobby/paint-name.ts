import { t } from '@/i18n';
import { paintDistance } from '@/session';
import { SWATCHES } from './swatches';

/** What a colour is called: a ready-made one by its name, any other by the nearest ("close to Teal"). */
export function paintName(paint: string): string {
  const nearest = SWATCHES.reduce((best, s) =>
    paintDistance(paint, s.paint) < paintDistance(paint, best.paint) ? s : best,
  );
  return nearest.paint === paint ? t(nearest.name) : t('colour.near', { name: t(nearest.name) });
}
