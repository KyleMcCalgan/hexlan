import { z } from 'zod';
import type { Ctx } from './context';
import { handTotal } from './hand';
import { neutralPieceNow } from './duel/places';
import { seatIdSchema, type SeatId } from './ids';
import { factsOf } from './placement';
import { fail } from './reject';
import { seatOf } from './seats';
import type { GameState } from './types';

/**
 * What is still to be done before the turn goes on (ADR-016): a list of steps, as plain data. A step does something, or
 * asks one or several players. Classic games have no such list.
 */
const n = z.number().int().min(0).max(1000);

/** Something one player has to decide. All questions of a step are open at the same time, in any order. */
export const questionSchema = z.discriminatedUnion('kind', [
  /** Cards of one's own choice from the bank, for a gold field. */
  z.strictObject({ kind: z.literal('gold'), seat: seatIdSchema, count: n }),
  /** A piece of a neutral colour that has to be placed (the published rules for two). */
  z.strictObject({
    kind: z.literal('neutral'),
    seat: seatIdSchema,
    piece: z.enum(['road', 'settlement']),
  }),
  /** Own cards for the other player, after two were taken for a token (the same rules). */
  z.strictObject({ kind: z.literal('giveBack'), seat: seatIdSchema, count: n }),
]);
export type Question = z.infer<typeof questionSchema>;
export type QuestionKind = Question['kind'];

export const flowStepSchema = z.discriminatedUnion('do', [
  z.strictObject({
    do: z.literal('ask'),
    /** The state version in which it was asked: it tells two questions of the same kind apart. */
    since: z.number().int().min(0),
    questions: z.array(questionSchema),
  }),
  /** The turn goes on in this phase. */
  z.strictObject({ do: z.literal('phase'), phase: z.enum(['SETUP', 'PRE_ROLL', 'MAIN']) }),
]);
export type FlowStep = z.infer<typeof flowStepSchema>;
export const flowSchema = z.array(flowStepSchema).min(1).max(40);

/** Puts steps before all that wait already. They begin with `ctx.goOn()`. */
export function insertSteps(ctx: Ctx, ...steps: FlowStep[]): void {
  const { turn } = ctx.s;
  turn.flow = [...steps, ...(turn.flow ?? [])];
}

export const ask = (ctx: Ctx, questions: Question[]): FlowStep => ({
  do: 'ask',
  since: ctx.s.stateVersion + 1,
  questions,
});

/** The question as it stands when its turn comes: nobody chooses more cards than there are (XR-02). */
function stillOpen(ctx: Ctx, q: Question): Question[] {
  if (q.kind === 'neutral') {
    const piece = neutralPieceNow(factsOf(ctx.s), q.piece);
    return piece === null ? [] : [{ ...q, piece }];
  }
  const from = q.kind === 'gold' ? ctx.s.bank : seatOf(ctx.s, q.seat).hand;
  const count = Math.min(q.count, handTotal(from));
  return count === 0 ? [] : [{ ...q, count }];
}

/** Carries out steps until somebody is asked, another phase needs the player, or nothing is left. */
export function runFlow(ctx: Ctx): void {
  const { turn } = ctx.s;
  for (;;) {
    const step = turn.flow?.[0];
    if (step === undefined) {
      delete turn.flow;
      return;
    }
    if (step.do === 'ask') step.questions = step.questions.flatMap((q) => stillOpen(ctx, q));
    if (step.do === 'ask' && step.questions.length > 0) {
      turn.phase = 'DECIDE';
      return;
    }
    turn.flow?.shift();
    if (step.do === 'phase') turn.phase = step.phase;
  }
}

/** The questions that are open now. */
export function openQuestions(state: Pick<GameState, 'turn'>): readonly Question[] {
  const { phase, flow } = state.turn;
  const step = flow?.[0];
  return phase === 'DECIDE' && step?.do === 'ask' ? step.questions : [];
}

export function questionFor<K extends QuestionKind>(
  state: Pick<GameState, 'turn'>,
  seat: SeatId,
  kind: K,
): Extract<Question, { kind: K }> | undefined {
  return openQuestions(state).find(
    (q): q is Extract<Question, { kind: K }> => q.seat === seat && q.kind === kind,
  );
}

/** The question this action answers. Refuses when the player was not asked that. */
export function asked<K extends QuestionKind>(ctx: Ctx, kind: K): Extract<Question, { kind: K }> {
  if (ctx.s.turn.phase !== 'DECIDE') fail('WRONG_PHASE');
  return questionFor(ctx.s, ctx.actor, kind) ?? fail('NOT_ASKED');
}

/** Takes an answered question out; the last answer lets the game go on. */
export function answered(ctx: Ctx, question: Question): void {
  const step = ctx.s.turn.flow?.[0];
  if (step?.do !== 'ask') return;
  const at = step.questions.findIndex((q) => q.seat === question.seat && q.kind === question.kind);
  step.questions.splice(at, 1);
  if (step.questions.length === 0) ctx.goOn();
}
