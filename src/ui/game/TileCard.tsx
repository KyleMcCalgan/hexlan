import type { GameView } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { NumberToken } from '../board/NumberToken';
import { Button } from '../components/Button';
import { useUpright } from '../hooks/use-upright';
import { Callout } from './PlaceCallout';
import { SeatLabel } from './SeatLabel';
import { tileInfo } from './tile-info';

const tappedTile = () => document.querySelector<SVGElement>('[data-look="info"]');

/** What a tapped tile gives, how often its number comes, and who stands at it. */
export function TileCard({
  view,
  hex,
  onClose,
}: {
  view: GameView;
  hex: string;
  onClose: () => void;
}) {
  const upright = useUpright();
  const info = tileInfo(view, hex);
  if (info === null) return null;
  const { resource, gold, token, owners, landHidden, tokenHidden } = info;
  return (
    <Callout find={tappedTile} tile tail docked={upright} onCancel={onClose}>
      <section
        aria-label={t('tile.title')}
        className={`callout ui-scale ${upright ? 'w-72' : 'w-56'}`}
        data-testid="tile-info"
      >
        <div className="flex items-center gap-1.5">
          {gold ? <Art name="gold" size={30} /> : null}
          {resource === null ? null : <Art name={resource} size={30} />}
          <h2 className="min-w-0 grow text-lg">
            {resource !== null
              ? t(`resource.${resource}`)
              : t(gold ? 'terrain.gold' : landHidden ? 'terrain.unknown' : 'terrain.desert')}
          </h2>
          <Button className="tile-close" aria-label={t('bar.close')} onClick={onClose}>
            <Art name="cross" size={18} />
          </Button>
        </div>
        {token === null ? (
          <p className="text-sm font-bold">
            {t(tokenHidden ? 'tile.hidden' : landHidden ? 'tile.desertInFog' : 'tile.nothing')}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-sm font-bold">
            <svg viewBox="0 0 44 44" width="38" height="38" aria-hidden="true">
              <NumberToken value={token} x={22} y={22} size={52} />
            </svg>
            <span>
              <span className="sr-only">{token}: </span>
              {t('tile.chance', { ways: info.ways, percent: info.percent })}
            </span>
          </p>
        )}
        {gold ? <p className="text-sm">{t('tile.gold')}</p> : null}
        {info.robber ? (
          <p className="flex items-center gap-1 text-sm font-bold text-bad">
            <Art name="robber" size={20} />
            {t('tile.robber')}
          </p>
        ) : null}
        {landHidden && !tokenHidden && token !== null ? (
          <p className="text-sm">{t('tile.landHidden')}</p>
        ) : null}
        {landHidden || tokenHidden ? null : owners.length === 0 ? (
          <p className="text-sm">{t('tile.nobody')}</p>
        ) : (
          <ul className="flex flex-col gap-1 border-t border-cream-300 pt-1.5 text-sm">
            {owners.map((o) => (
              <li key={o.seat} className="flex items-center justify-between gap-2">
                <SeatLabel view={view} seat={o.seat} />
                <span className="flex shrink-0 gap-1.5 font-extrabold">
                  {(
                    [
                      ['city', o.cities],
                      ['settlement', o.settlements],
                      ['road', o.roads],
                      ['ship', o.ships],
                    ] as const
                  ).map(([piece, n]) =>
                    n === 0 ? null : (
                      <span key={piece} className="inline-flex items-center">
                        <Art name={piece} size={20} />
                        <span className="sr-only">
                          {t('players.piecesOf', { piece: t(`build.${piece}`), n })}
                        </span>
                        <span aria-hidden="true">{`×${String(n)}`}</span>
                      </span>
                    ),
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Callout>
  );
}
