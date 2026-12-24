import { useState } from 'react';
import { t } from '@/i18n';
import { useScreenStore } from '@/stores';
import { BoardPreview } from '../board/BoardPreview';
import { SEATS, TERRAINS } from '../board/preview-data';
import { TerrainDefs } from '../board/TerrainDefs';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { useBack } from '../hooks/use-back';
import { Panel } from '../components/Panel';
import { PlayerBadge } from '../components/PlayerBadge';
import { ResourceChip } from '../components/ResourceChip';
import { Stepper } from '../components/Stepper';

// Static class names so Tailwind can see them. Token name, then its swatch class.
const SWATCHES: [string, string][] = [
  ['paper-50', 'bg-paper-50'],
  ['paper-100', 'bg-paper-100'],
  ['paper-200', 'bg-paper-200'],
  ['ink-900', 'bg-ink-900'],
  ['ink-700', 'bg-ink-700'],
  ['ink-500', 'bg-ink-500'],
  ['sea-300', 'bg-sea-300'],
  ['sea-500', 'bg-sea-500'],
  ['accent-600', 'bg-accent-600'],
  ['seat-1', 'bg-seat-1'],
  ['seat-2', 'bg-seat-2'],
  ['seat-3', 'bg-seat-3'],
  ['seat-4', 'bg-seat-4'],
  ['ok', 'bg-ok'],
  ['warn', 'bg-warn'],
  ['bad', 'bg-bad'],
];

const PLAYER_NAME = {
  1: 'design.player.1',
  2: 'design.player.2',
  3: 'design.player.3',
  4: 'design.player.4',
} as const;

/** A first, static look at the visual direction (D-043 to D-046). Not a production screen. */
export function DesignScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  const leave = () => {
    navigate('home');
  };
  useBack(leave);
  const [quantity, setQuantity] = useState(2);
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-4 p-4 pt-17">
      <BackButton onClick={leave} />
      <TerrainDefs />
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">{t('design.title')}</h1>
        <p className="text-ink-700">{t('design.intro')}</p>
      </header>

      <Panel title={t('design.board')}>
        <BoardPreview />
      </Panel>

      <Panel title={t('design.colours')}>
        <ul className="grid list-none grid-cols-4 gap-2 pl-0 sm:grid-cols-8">
          {SWATCHES.map(([name, swatch]) => (
            <li key={name} className="flex flex-col gap-1 text-xs">
              <span className={`h-10 rounded-sm border border-ink-900/30 ${swatch}`} />
              <span className="break-all">{name}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-ink-700">{t('design.colours.note')}</p>
      </Panel>

      <Panel title={t('design.type')}>
        <p className="font-display text-3xl font-semibold">{t('design.type.display')}</p>
        <p>{t('design.type.body')}</p>
        <p className="tabular-nums">{t('design.type.numbers')}</p>
      </Panel>

      <Panel title={t('design.buttons')}>
        <div className="flex flex-wrap items-start gap-3">
          <Button variant="primary" large>
            {t('design.button.primary')}
          </Button>
          <Button variant="secondary">{t('design.button.secondary')}</Button>
          <Button variant="quiet">{t('design.button.quiet')}</Button>
          <Button variant="danger">{t('design.button.danger')}</Button>
          <Button variant="primary" disabledReason={t('design.button.disabledReason')}>
            {t('design.button.disabled')}
          </Button>
        </div>
      </Panel>

      <Panel title={t('design.chips')}>
        <div className="flex flex-wrap gap-2">
          {TERRAINS.map((terrain, i) => (
            <ResourceChip
              key={terrain}
              terrain={terrain}
              count={terrain === 'desert' ? undefined : i + 1}
            />
          ))}
        </div>
      </Panel>

      <Panel title={t('design.players')}>
        <div className="flex flex-wrap gap-2">
          {SEATS.map((seat) => (
            <PlayerBadge key={seat} seat={seat} name={t(PLAYER_NAME[seat])} />
          ))}
        </div>
      </Panel>

      <Panel title={t('design.stepper')}>
        <Stepper
          label={t('design.stepper.label')}
          value={quantity}
          min={0}
          max={9}
          onChange={setQuantity}
        />
      </Panel>
    </main>
  );
}
