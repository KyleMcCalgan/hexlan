import { CardsDialog, type CardsDialogProps } from '../game/CardsDialog';

/** The development cards in hand: read, buy and play them. Two kinds ask for resources first. */
export function CardsSheet(props: CardsDialogProps) {
  return <CardsDialog {...props} />;
}
