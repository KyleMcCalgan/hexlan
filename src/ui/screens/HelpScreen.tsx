import { useEffect, useRef, useState } from 'react';
import type { GameConfig } from '@/engine';
import { t } from '@/i18n';
import { useScreenStore, useSessionStore, type ActiveSession } from '@/stores';
import { Art } from '../art';
import { Button } from '../components/Button';
import { MenuPage } from '../components/MenuPage';
import { ChapterIcon } from '../help/ChapterIcon';
import { CHAPTERS, ChapterText, PARTS, chapterNumber, type ChapterId } from '../help/chapters';
import { inYourGame } from '../help/in-game';
import { h } from '../help/text';
import { useObservable } from '../hooks/use-observable';
import '../theme/help.css';

/** The chapter last read during a game: a player looks something up, plays on and looks again. */
let lastInGame: ChapterId | null = null;
const remember = (id: ChapterId | null) => {
  lastInGame = id;
};

/** Beside a chapter the contents scroll by themselves: brings the entry of this chapter into sight. */
function keepInSight(contents: HTMLElement | null): void {
  const entry = contents?.querySelector('[data-shown="true"]');
  if (contents === null || entry == null) return;
  const [box, list] = [entry.getBoundingClientRect(), contents.getBoundingClientRect()];
  if (box.top < list.top || box.bottom > list.bottom)
    contents.scrollTop += (box.top + box.bottom - list.top - list.bottom) / 2;
}

/**
 * The rulebook (D-099): contents, and one chapter at a time. A wide window shows both beside each other. Opened from
 * the menu of a game, that game goes on underneath (AppShell).
 */
export function HelpScreen() {
  const from = useScreenStore((s) => s.helpFrom);
  const leave = useScreenStore((s) => s.leaveHelp);
  const session = useSessionStore((s) => s.session);
  const inGame = from === 'game' && session !== null;
  const [chapter, setChapter] = useState<ChapterId | null>(() => (inGame ? lastInGame : null));
  const heading = useRef<HTMLHeadingElement>(null);
  const contents = useRef<HTMLElement>(null);
  /** The reader has turned a page: only then does the focus move. */
  const turned = useRef<ChapterId | 'contents' | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    keepInSight(contents.current);
    const to = turned.current;
    turned.current = null;
    if (to === null) return;
    if (to === 'contents')
      contents.current?.querySelector('button')?.focus({ preventScroll: true });
    else heading.current?.focus({ preventScroll: true });
  }, [chapter]);

  const open = (id: ChapterId | null) => {
    turned.current = id ?? 'contents';
    if (inGame) remember(id);
    setChapter(id);
  };
  // Beside the contents there is always a chapter, on a narrow screen only one that was chosen.
  const shown = chapter ?? CHAPTERS[0];
  const at = CHAPTERS.indexOf(shown);
  const next = CHAPTERS[at + 1];
  const number = chapterNumber(shown);

  return (
    <MenuPage title={t('help.title')} wide testId="help">
      <div className="help" data-reading={chapter !== null}>
        <nav ref={contents} className="help-contents" aria-label={h('contents')}>
          <p className="help-intro">{h('intro')}</p>
          {PARTS.map((part) => (
            <section key={part.id}>
              <h2 className="group-title">{h(`part.${part.id}`)}</h2>
              <ol>
                {part.chapters.map((id) => {
                  const n = chapterNumber(id);
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className="card-row help-entry"
                        aria-current={id === shown && chapter !== null ? 'page' : undefined}
                        data-shown={id === shown}
                        data-testid={`help-to-${id}`}
                        onClick={() => {
                          open(id);
                        }}
                      >
                        <ChapterIcon id={id} size={26} />
                        <span className="grow">
                          {n === null ? '' : `${n}. `}
                          {h(`${id}.title`)}
                        </span>
                        <Art name="chevron" size={16} />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </nav>
        <article
          key={shown}
          className="help-chapter"
          data-testid="help-chapter"
          data-chapter={shown}
          aria-labelledby="help-heading"
          style={{ ['--chapter' as string]: number === null ? "''" : `'${number}.'` }}
          data-numbered={number !== null}
        >
          <h2 id="help-heading" ref={heading} tabIndex={-1}>
            <ChapterIcon id={shown} size={38} />
            <span>
              {number === null ? '' : `${number}. `}
              {h(`${shown}.title`)}
            </span>
          </h2>
          {session === null ? null : <InYourGame session={session} chapter={shown} />}
          <ChapterText id={shown} />
          {next === undefined ? null : (
            <button
              type="button"
              className="card-row help-entry help-next"
              onClick={() => {
                open(next);
              }}
            >
              <span className="grow">{h('next', { title: h(`${next}.title`) })}</span>
              <Art name="chevron" size={18} />
            </button>
          )}
        </article>
        <div className="help-foot">
          {inGame ? <YourMove session={session} /> : null}
          <Button
            large
            className="help-to-contents"
            onClick={() => {
              open(null);
            }}
          >
            {h('contents')}
          </Button>
          <Button variant="primary" large onClick={leave}>
            {inGame ? h('backToGame') : t('common.back')}
          </Button>
        </div>
      </div>
    </MenuPage>
  );
}

function InYourGame({ session, chapter }: { session: ActiveSession; chapter: ChapterId }) {
  const config: GameConfig | undefined = useObservable(session.lobby)?.config;
  const lines = config === undefined ? [] : inYourGame(chapter, config);
  if (lines.length === 0) return null;
  return (
    <aside className="help-yours" data-testid="help-yours" aria-label={h('yours')}>
      <strong>{h('yours')}</strong>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </aside>
  );
}

/** Says it when the others are waiting for this player, who cannot see the board now. */
function YourMove({ session }: { session: ActiveSession }) {
  const hints = useObservable(session.hints);
  const waiting = hints?.seat != null && hints.waitingFor.includes(hints.seat);
  return (
    <p role="status" className="help-move" data-testid="help-move">
      {waiting ? h('yourMove') : ''}
    </p>
  );
}
