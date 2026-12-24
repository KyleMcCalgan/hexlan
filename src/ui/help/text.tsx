import type { ReactNode } from 'react';
import { fill, helpEn, type HelpKey } from '@/i18n';
import { FACTS } from './facts';

type Params = Record<string, string | number>;

/** A text of the rulebook with its numbers and names filled in. The marks for bold print stay. */
export function h(key: HelpKey, params: Params = {}): string {
  return fill(helpEn[key], { ...FACTS, trade: helpEn['trade.title'], ...params });
}

/** The same for the page: what stands between two pairs of stars is bold. */
export function rich(key: HelpKey): ReactNode {
  return h(key)
    .split('**')
    .map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part));
}

export function P({ k }: { k: HelpKey }) {
  return <p>{rich(k)}</p>;
}

/** The first paragraph of a chapter: what matters most. */
export function Lead({ k }: { k: HelpKey }) {
  return <p className="help-lead">{rich(k)}</p>;
}

/** Points, or steps that follow each other. */
export function Items({ keys, steps = false }: { keys: readonly HelpKey[]; steps?: boolean }) {
  const List = steps ? 'ol' : 'ul';
  return (
    <List className={steps ? 'help-steps' : 'help-points'}>
      {keys.map((k) => (
        <li key={k}>
          <span>{rich(k)}</span>
        </li>
      ))}
    </List>
  );
}

/** One numbered part of a chapter. */
export function Part({ title, children }: { title: HelpKey; children: ReactNode }) {
  return (
    <section className="help-part">
      <h3>{h(title)}</h3>
      {children}
    </section>
  );
}
