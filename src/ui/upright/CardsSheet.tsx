import { askedCard, NO_CARDS } from '../game/dev-cards';
import type { CardsDialogProps } from '../game/CardsDialog';
import { CardList } from './CardList';
import { MonopolySheet } from './MonopolySheet';
import { PlentySheet } from './PlentySheet';

/** The development cards in hand: read, buy and play them. Two kinds ask for resources first. */
export function CardsSheet(props: CardsDialogProps) {
  const { view, hints, rolling, form, onForm, onPlay, onClose } = props;
  const card = askedCard(form.asking, hints, rolling);
  if (card === null) return <CardList key="list" {...props} />;
  const step = {
    view,
    form,
    onForm,
    onPlay,
    onClose,
    onBack: () => {
      onForm({ ...NO_CARDS, chosen: form.chosen });
    },
  };
  // The key opens a new sheet for each step, so a screen reader hears its title and the focus starts there.
  return card === 'monopoly' ? (
    <MonopolySheet key={card} {...step} />
  ) : (
    <PlentySheet key={card} {...step} />
  );
}
