import type { DevCardType } from '@/engine';
import { t } from '@/i18n';
import { Art, type ArtName } from '../art';

export const CARD_ART: Record<DevCardType, ArtName> = {
  knight: 'knight',
  road_building: 'path',
  year_of_plenty: 'sacks',
  monopoly: 'scroll',
  victory_point: 'trophy',
};

/** The face of a development card: its name over a small landscape. A rendered picture can replace the inside. */
export function DevCard({ type, large = false }: { type: DevCardType; large?: boolean }) {
  return (
    <div className={`dev-card ${large ? 'dev-card-large' : ''}`} data-card={type}>
      <p className="dev-card-name">{t(`dev.${type}`)}</p>
      <div className={`dev-card-picture ${type === 'victory_point' ? 'dev-card-point' : ''}`}>
        <Art name={CARD_ART[type]} size={large ? 84 : 46} />
      </div>
    </div>
  );
}
