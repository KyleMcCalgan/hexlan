import type { DevCardType, OrdinaryTerrain, Resource } from '@/engine';
import type { HelpKey } from '@/i18n';
import { t } from '@/i18n';
import { CONFIG_RANGES, COSTS, DEFAULT_SUPPLIES, PRESET_IDS, waysToRoll } from '@/session';
import { Art, type ArtName } from '../art';
import { NumberToken } from '../board/NumberToken';
import { SeatBadge } from '../board/SeatMarker';
import { terrainPicture } from '../board/pictures';
import { DevCard } from '../game/DevCard';
import { RESOURCE_LIST, bundleText } from '../game/format';
import { DECK, FACTS, LAND, POINTS, STANDARD, TWO } from './facts';
import { h, rich } from './text';

function Head({ keys }: { keys: readonly HelpKey[] }) {
  return (
    <thead>
      <tr>
        {keys.map((k) => (
          <th key={k} scope="col">
            {h(k)}
          </th>
        ))}
      </tr>
    </thead>
  );
}

const points = (n: number) => (n === 1 ? h('points.one') : h('points.many', { n }));

/** The cards of a price as pictures, and in words for a screen reader. */
function Price({ cost }: { cost: Partial<Record<Resource, number>> }) {
  return (
    <span className="help-price">
      <span className="sr-only">{bundleText(cost)}</span>
      {RESOURCE_LIST.filter((r) => cost[r] !== undefined).map((r) => (
        <span key={r} aria-hidden="true">
          {cost[r] === 1 ? null : `${cost[r]}×`}
          <Art name={r} size={26} />
        </span>
      ))}
    </span>
  );
}

const PRICES = [
  ['road', 'road', null],
  ['settlement', 'settlement', POINTS.settlement],
  ['city', 'city', POINTS.city],
  ['devCard', 'cards', null],
] as const;

export function Costs() {
  return (
    <table className="help-table" data-testid="help-costs">
      <Head keys={['col.piece', 'col.cost']} />
      <tbody>
        {PRICES.map(([id, art]) => (
          <tr key={id}>
            <th scope="row">
              <span className="help-thing">
                <Art name={art} size={32} />
                {t(`build.${id}`)}
              </span>
            </th>
            <td>
              <Price cost={COSTS[id]} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Points() {
  const rows: [ArtName, string, number][] = [
    ['settlement', t('build.settlement'), POINTS.settlement],
    ['city', t('build.city'), POINTS.city],
    ['road', t('players.longestRoad'), POINTS.award],
    ['knight', t('players.largestArmy'), POINTS.award],
    ['cards', t('dev.victory_point'), POINTS.card],
  ];
  return (
    <table className="help-table">
      <Head keys={['col.piece', 'col.points']} />
      <tbody>
        {rows.map(([art, name, n]) => (
          <tr key={name}>
            <th scope="row">
              <span className="help-thing">
                <Art name={art} size={32} />
                {name}
              </span>
            </th>
            <td>{points(n)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const TERRAINS: readonly (readonly [OrdinaryTerrain, Resource | null])[] = [
  ['forest', 'lumber'],
  ['hills', 'brick'],
  ['pasture', 'wool'],
  ['fields', 'grain'],
  ['mountains', 'ore'],
  ['desert', null],
];

export function Lands() {
  return (
    <table className="help-table">
      <Head keys={['col.land', 'col.gives', 'col.tiles']} />
      <tbody>
        {TERRAINS.map(([terrain, resource]) => (
          <tr key={terrain}>
            <th scope="row">
              <span className="help-thing">
                <img src={terrainPicture(terrain, false)} alt="" width="46" height="60" />
                {t(`terrain.${terrain}`)}
              </span>
            </th>
            <td>
              {resource === null ? (
                h('points.none')
              ) : (
                <span className="help-thing">
                  <Art name={resource} size={26} />
                  {t(`resource.${resource}`)}
                </span>
              )}
            </td>
            <td>{LAND[terrain]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const TOTALS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** How often each total comes up. */
export function Chances() {
  return (
    <table className="help-table help-chances">
      <Head keys={['col.number', 'col.ways', 'col.chance']} />
      <tbody>
        {TOTALS.map((n) => {
          const ways = waysToRoll(n);
          return (
            <tr key={n}>
              <th scope="row">
                <span className="sr-only">{n}</span>
                {n === 7 ? (
                  <span className="help-robber" aria-hidden="true">
                    7
                    <Art name="robber" size={26} />
                  </span>
                ) : (
                  <svg viewBox="-16 -16 32 33" width="38" height="38" aria-hidden="true">
                    <NumberToken value={n} x={0} y={0} size={40} />
                  </svg>
                )}
              </th>
              <td>{ways}</td>
              <td>
                <span className="help-chance">
                  <span
                    className="help-bar"
                    style={{ width: `${(ways / 6) * 100}%` }}
                    data-best={n === 6 || n === 8}
                  />
                  <span>{Math.round((ways / 36) * 100)}%</span>
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Who places when: down the line and back again. */
export function SetupOrder() {
  const seats = [1, 2, 3, 4] as const;
  const row = (list: readonly (1 | 2 | 3 | 4)[], title: HelpKey) => (
    <div>
      <span className="help-round">{h(title)}</span>
      <span className="help-order">
        {list.map((seat, i) => (
          <span key={seat} className="help-seat">
            {i === 0 ? null : <Art name="arrow" size={20} />}
            <SeatBadge seat={seat} size={30} />
            <strong>{seat}</strong>
          </span>
        ))}
      </span>
    </div>
  );
  return (
    <div role="img" aria-label={h('setup.orderPicture')} className="card-row help-rounds">
      {row(seats, 'setup.round1')}
      {row([...seats].reverse(), 'setup.round2')}
    </div>
  );
}

export function Discards() {
  const held = [FACTS.safe, FACTS.safe + 1, FACTS.safe + 2, FACTS.safe + 3, FACTS.safe + 6];
  return (
    <table className="help-table">
      <caption>{h('robber.discardTable')}</caption>
      <Head keys={['col.cards', 'col.standard', 'col.two']} />
      <tbody>
        {held.map((n) => (
          <tr key={n}>
            <th scope="row">{n}</th>
            {[FACTS.safe, FACTS.safeTwo].map((safe) => (
              <td key={safe}>{n > safe ? Math.floor(n / 2) : 0}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const CARDS: readonly DevCardType[] = [
  'knight',
  'road_building',
  'year_of_plenty',
  'monopoly',
  'victory_point',
];

export function Cards() {
  return (
    <ul className="help-cards">
      {CARDS.map((type) => (
        <li key={type} className="card-row">
          {/* The card names itself; the heading beside it is the one that is read out. */}
          <span aria-hidden="true">
            <DevCard type={type} />
          </span>
          <div>
            <h4>{t(`dev.${type}`)}</h4>
            <p className="help-small">{h('cards.inDeck', { n: DECK[type] })}</p>
            <p>{rich(`cards.${type}`)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Styles() {
  return (
    <dl className="help-styles">
      {PRESET_IDS.map((id) => (
        <div key={id} className="card-row">
          <dt>{t(`rules.preset.${id}`)}</dt>
          <dd>{t(`rules.style.${id}`)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Options() {
  const range = ({ min, max }: { min: number; max: number }) => `${min}–${max}`;
  const rows: [string, string | number, string | number, string][] = [
    [
      t('rules.victoryTarget'),
      STANDARD.victoryTarget,
      TWO.victoryTarget,
      range({ min: CONFIG_RANGES.victoryTarget.min, max: FACTS.targetMax }),
    ],
    [
      t('rules.discardLimit'),
      STANDARD.discardLimit,
      TWO.discardLimit,
      range(CONFIG_RANGES.discardLimit),
    ],
    [
      t('rules.longestRoadMin'),
      STANDARD.longestRoadMin,
      TWO.longestRoadMin,
      range(CONFIG_RANGES.longestRoadMin),
    ],
    [
      t('rules.largestArmyMin'),
      STANDARD.largestArmyMin,
      TWO.largestArmyMin,
      range(CONFIG_RANGES.largestArmyMin),
    ],
    [
      t('rules.portRate.generic'),
      `${STANDARD.portRates.generic}:1`,
      `${TWO.portRates.generic}:1`,
      `${CONFIG_RANGES.genericPortRate.min}:1–${CONFIG_RANGES.genericPortRate.max}:1`,
    ],
    [
      t('rules.portRate.specific'),
      `${STANDARD.portRates.specific}:1`,
      `${TWO.portRates.specific}:1`,
      `${CONFIG_RANGES.specificPortRate.min}:1–${CONFIG_RANGES.specificPortRate.max}:1`,
    ],
  ];
  return (
    <table className="help-table help-options">
      <Head keys={['col.option', 'col.standard', 'col.two', 'col.range']} />
      <tbody>
        {rows.map(([name, standard, two, allowed]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td>{standard}</td>
            <td>{two}</td>
            <td>{allowed}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Pieces() {
  const rows = [
    ['road', DEFAULT_SUPPLIES.roads],
    ['settlement', DEFAULT_SUPPLIES.settlements],
    ['city', DEFAULT_SUPPLIES.cities],
  ] as const;
  return (
    <table className="help-table">
      <Head keys={['col.piece', 'col.each']} />
      <tbody>
        {rows.map(([id, n]) => (
          <tr key={id}>
            <th scope="row">
              <span className="help-thing">
                <Art name={id} size={32} />
                {t(`build.${id}`)}
              </span>
            </th>
            <td>{n}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
