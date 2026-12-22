import type { DevCardType, GameView } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { DevCard } from './DevCard';
import { ruleText } from './dev-cards';

/** The card this player has just bought. Nobody else learns which one it is. It stays until it has been read. */
export function BoughtDialog({
  view,
  card,
  deck,
  onClose,
}: {
  view: GameView;
  card: DevCardType;
  deck: number;
  onClose: () => void;
}) {
  const point = card === 'victory_point';
  return (
    <Dialog
      game
      title={t('dev.youBought', { card: t(`dev.${card}`) })}
      onClose={onClose}
      testId="bought"
    >
      <div className="flex items-center justify-center gap-5">
        <div className="card-reveal">
          <DevCard type={card} large />
          <span className="card-reveal-back" aria-hidden="true">
            <Art name="cardBack" size={150} />
          </span>
        </div>
        <div className="flex max-w-44 flex-col items-center gap-2 text-center">
          <p className="leading-snug font-extrabold">{ruleText(card, view)}</p>
          {point ? null : (
            <p className="chip gap-1.5 px-2.5 whitespace-normal">
              <Art name="lock" size={22} />
              {t('dev.notThisTurn')}
            </p>
          )}
          <p className="chip px-2.5">{t('build.inDeck', { n: deck })}</p>
          <Button variant="primary" className="min-w-28" onClick={onClose}>
            {t('dev.ok')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
