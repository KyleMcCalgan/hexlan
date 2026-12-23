import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import { nearestFreePaint } from '@/session';
import type { Seat } from '../board/preview-data';
import { Button } from '../components/Button';
import { hexToHsv, hsvToHex } from './colour';
import { isHardToSee } from './ground';
import { ownerOf, type Other } from './others';
import { paintName } from './paint-name';
import { PaintPreview } from './PaintPreview';
import { PaintSquare } from './PaintSquare';

/** Any colour: a draft that is sent only when the player says so. */
export function PaintPicker({
  seat,
  start,
  others,
  onUse,
  onBack,
}: {
  seat: Seat;
  start: string;
  others: readonly Other[];
  onUse: (paint: string) => void;
  onBack: () => void;
}) {
  // The hex is kept beside the sliders' values: a grey has no hue of its own, and the bar must not jump.
  const [draft, setDraft] = useState(() => ({ hsv: hexToHsv(start), paint: start }));
  const square = useRef<HTMLDivElement>(null);
  useEffect(() => {
    square.current?.focus();
  }, []);
  const { hsv, paint } = draft;
  const taken = others.map((o) => o.paint);
  const owner = ownerOf(paint, others);
  const tooClose = owner === undefined ? undefined : t('picker.tooClose', { name: owner.name });
  return (
    <div className="paint-picker">
      <div className="paint-pick">
        <PaintSquare
          squareRef={square}
          value={hsv}
          paint={paint}
          taken={taken}
          onChange={(next) => {
            setDraft({ hsv: next, paint: hsvToHex(next) });
          }}
        />
        <input
          type="range"
          className="paint-hue"
          min={0}
          max={359}
          value={Math.round(hsv.h) % 360}
          aria-label={t('picker.hue')}
          onChange={(event) => {
            const next = { ...hsv, h: Number(event.target.value) };
            setDraft({ hsv: next, paint: hsvToHex(next) });
          }}
        />
      </div>
      <div className="paint-side">
        <PaintPreview seat={seat} paint={paint} />
        {/* Always as high: the square must not move under a finger when a warning comes or goes. */}
        <div className="paint-say">
          <p role="status" data-bad={tooClose !== undefined}>
            {tooClose ?? (isHardToSee(paint) ? t('picker.hard') : paintName(paint))}
          </p>
          {owner === undefined ? null : (
            <Button
              onClick={() => {
                const free = nearestFreePaint(paint, taken);
                setDraft({ hsv: hexToHsv(free), paint: free });
              }}
            >
              {t('picker.nearest')}
            </Button>
          )}
        </div>
        <div className="paint-buttons">
          <Button onClick={onBack}>{t('common.back')}</Button>
          <Button
            variant="confirm"
            disabledReason={tooClose}
            // The reason already stands above.
            onUnavailable={() => undefined}
            onClick={() => {
              onUse(paint);
            }}
          >
            {t('picker.use')}
          </Button>
        </div>
      </div>
    </div>
  );
}
