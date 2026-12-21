import { useState } from 'react';
import type { Action, DevCardType, GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { RESOURCE_LIST, resourceName } from './format';

interface DevCardPanelProps {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
}

const SELECT = 'min-h-11 border border-ink-900/40 px-2';

function ResourceSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Resource;
  onChange: (r: Resource) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      className={SELECT}
      onChange={(e) => {
        onChange(e.target.value as Resource);
      }}
    >
      {RESOURCE_LIST.map((r) => (
        <option key={r} value={r}>
          {resourceName(r)}
        </option>
      ))}
    </select>
  );
}

export function DevCardPanel({ view, hints, run }: DevCardPanelProps) {
  const [open, setOpen] = useState<'year_of_plenty' | 'monopoly' | null>(null);
  const [first, setFirst] = useState<Resource>('brick');
  const [second, setSecond] = useState<Resource>('lumber');
  const [mono, setMono] = useState<Resource>('ore');
  const cards = view.me?.devCards ?? [];
  if (view.me === undefined) return null;

  const play = (type: DevCardType) => {
    if (type === 'knight') run({ type: 'PLAY_KNIGHT' });
    else if (type === 'road_building') run({ type: 'PLAY_ROAD_BUILDING' });
    else if (type === 'year_of_plenty' || type === 'monopoly') setOpen(type);
  };

  return (
    <Panel title={t('dev.title')}>
      {cards.length === 0 ? <p>{t('dev.none')}</p> : null}
      <ul className="flex flex-col gap-2" data-testid="dev-cards">
        {cards.map((c, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            <span className="font-bold">{t(`dev.${c.type}`)}</span>
            {c.played ? <span className="text-sm">({t('dev.played')})</span> : null}
            {!c.played && c.boughtThisTurn ? (
              <span className="text-sm">({t('dev.bought')})</span>
            ) : null}
            {!c.played && c.type === 'victory_point' ? (
              <span className="text-sm">({t('dev.vpHidden')})</span>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {hints.playableCards.map((type) => (
          <Button
            key={type}
            onClick={() => {
              play(type);
            }}
          >
            {`${t('dev.play')} ${t(`dev.${type}`)}`}
          </Button>
        ))}
      </div>
      {open === 'year_of_plenty' ? (
        <div className="flex flex-col gap-2" data-testid="yop">
          <p className="font-bold">{t('dev.yop.title')}</p>
          <div className="flex gap-2">
            <ResourceSelect label={`${t('dev.yop.title')} 1`} value={first} onChange={setFirst} />
            <ResourceSelect label={`${t('dev.yop.title')} 2`} value={second} onChange={setSecond} />
          </div>
          <div className="flex gap-2">
            <Button
              variant="primary"
              onClick={() => {
                run({ type: 'PLAY_YEAR_OF_PLENTY', take: [first, second] });
                setOpen(null);
              }}
            >
              {t('dev.confirm')}
            </Button>
            <Button
              onClick={() => {
                setOpen(null);
              }}
            >
              {t('act.cancel')}
            </Button>
          </div>
        </div>
      ) : null}
      {open === 'monopoly' ? (
        <div className="flex flex-col gap-2" data-testid="monopoly">
          <p className="font-bold">{t('dev.monopoly.title')}</p>
          <ResourceSelect label={t('dev.monopoly.title')} value={mono} onChange={setMono} />
          <div className="flex gap-2">
            <Button
              variant="primary"
              onClick={() => {
                run({ type: 'PLAY_MONOPOLY', resource: mono });
                setOpen(null);
              }}
            >
              {t('dev.confirm')}
            </Button>
            <Button
              onClick={() => {
                setOpen(null);
              }}
            >
              {t('act.cancel')}
            </Button>
          </div>
        </div>
      ) : null}
    </Panel>
  );
}
