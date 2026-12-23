import type { Action, GameView } from '@/engine';
import type { CardsForm } from '../game/dev-cards';

/** The second step of a card that asks for resources. */
export interface CardStepProps {
  view: GameView;
  form: CardsForm;
  onForm: (change: Partial<CardsForm>) => void;
  onPlay: (action: Action) => void;
  onClose: () => void;
  /** Back to the cards. */
  onBack: () => void;
}
