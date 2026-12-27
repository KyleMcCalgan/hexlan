import type { ReactNode } from 'react';
import type { Action, GameHints, GameView } from '@/engine';
import type { BankChoice, TradeForm, tradeState } from '../game/trade';

/** What each of the three faces of the trade sheet is made from. */
export interface TradeProps {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
  onBank: (choice: BankChoice) => void;
  form: TradeForm;
  onForm: (change: Partial<TradeForm>) => void;
  state: NonNullable<ReturnType<typeof tradeState>>;
  /** The line that says what is missing. */
  message: ReactNode;
}
