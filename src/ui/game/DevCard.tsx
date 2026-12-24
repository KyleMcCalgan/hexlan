import type { DevCardType } from '@/engine';
import { t } from '@/i18n';
import type { ArtName } from '../art';
import { cardPicture } from '../cards/pictures';

/** The sign of a kind of card where its picture would be too small to see. */
export const CARD_ART: Record<DevCardType, ArtName> = {
  knight: 'knight',
  road_building: 'path',
  year_of_plenty: 'sacks',
  monopoly: 'scroll',
  victory_point: 'trophy',
};

/** The picture is there in the same frame as the card, also when it turns over. */
const STILL = { alt: '', decoding: 'sync', draggable: false } as const;

/** The face of a development card: a scene in a brass frame, and its name on the plate. As wide as its place. */
export function DevCard({ type, large = false }: { type: DevCardType; large?: boolean }) {
  return (
    <div className={`dev-card ${large ? 'dev-card-large' : ''}`} data-card={type}>
      <span className="dev-card-picture">
        <img {...STILL} src={cardPicture(type)} />
      </span>
      <img
        {...STILL}
        className="dev-card-frame"
        src={cardPicture(large ? 'frame-large' : 'frame-small')}
      />
      <p className="dev-card-name">{t(`dev.${type}`)}</p>
    </div>
  );
}

/** A glimpse of the scene, for the summary. */
export function DevCardGlimpse({ type }: { type: DevCardType }) {
  return <img {...STILL} src={cardPicture(type)} data-glimpse={type} />;
}

/** The back, the same for every card. */
export function DevCardBack() {
  return <img {...STILL} className="dev-card-back" src={cardPicture('back')} data-card-back="" />;
}
