import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { t } from '@/i18n';
import { Art } from '../art';

export interface Slide {
  id: string;
  /** What the dot of this slide is called. */
  name: string;
  /** One button that fills the slide. */
  card: ReactNode;
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How far the row is scrolled when this slide is at rest, where the first one is at the start. */
const restOf = (row: HTMLElement, slide: HTMLElement) =>
  slide.offsetLeft - ((row.firstElementChild as HTMLElement | null)?.offsetLeft ?? 0);

/** The slide last looked at, while the app is open: coming back from its screen lands on it again. */
let last = 0;

/**
 * Slides side by side, one in full and the next one peeping in. The browser's own scrolling and snapping do
 * the swiping; this adds the dots, the arrows and the arrow keys.
 */
export function Carousel({ label, slides }: { label: string; slides: Slide[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(last);
  const slide = (i: number) => row.current?.children[i] as HTMLElement | undefined;

  useLayoutEffect(() => {
    const [el, start] = [row.current, row.current?.children[last]];
    if (el !== null && start instanceof HTMLElement) el.scrollLeft = restOf(el, start);
  }, []);

  const show = (i: number) => {
    const to = slide(i);
    if (row.current === null || to === undefined) return;
    row.current.scrollTo({
      left: restOf(row.current, to),
      behavior: calm() ? 'instant' : 'smooth',
    });
  };
  const nearest = (): number => {
    const el = row.current;
    if (el === null) return 0;
    const off = slides.map((_, i) => {
      const s = slide(i);
      return s === undefined ? Infinity : Math.abs(restOf(el, s) - el.scrollLeft);
    });
    return off.indexOf(Math.min(...off));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const from = slides.findIndex((_, i) => slide(i)?.contains(document.activeElement));
    const next = slide(from + step);
    if (step === 0 || from < 0) return;
    event.preventDefault();
    next?.querySelector('button')?.focus({ preventScroll: true });
    if (next !== undefined) show(from + step);
  };
  const turn = (step: 1 | -1, name: string) => (
    <button
      type="button"
      className="btn home-turn"
      aria-label={name}
      aria-disabled={slides[at + step] === undefined || undefined}
      onClick={() => {
        show(at + step);
      }}
    >
      <Art name="chevron" size={18} />
    </button>
  );

  return (
    <section className="home-carousel" aria-roledescription="carousel" aria-label={label}>
      <ul
        ref={row}
        className="home-row"
        data-testid="home-cards"
        onScroll={() => {
          if (row.current === null) return; // the screen has gone in the middle of a swipe
          last = nearest();
          setAt(last);
        }}
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          // A finger or the mouse puts the focus there too, but then the tap itself decides what happens.
          if (event.target.matches(':focus-visible'))
            show(slides.findIndex((_, i) => slide(i)?.contains(event.target)));
        }}
        onClickCapture={(event) => {
          // A tap on the edge of the next card brings that card here instead of opening it unseen.
          const el = row.current;
          const i = slides.findIndex((_, n) => slide(n)?.contains(event.target as Node));
          const hit = slide(i);
          if (el === null || hit === undefined) return;
          if (
            event.detail === 0 || // the keyboard or a screen reader, which has just read it out
            el.scrollWidth <= el.clientWidth || // all of them are in sight
            Math.abs(restOf(el, hit) - el.scrollLeft) < hit.offsetWidth / 2
          ) {
            last = i;
            return;
          }
          event.stopPropagation();
          show(i);
        }}
      >
        {slides.map((s, i) => (
          <li key={s.id} className="home-slide" data-active={i === at}>
            {s.card}
          </li>
        ))}
      </ul>
      <div className="home-dots">
        {turn(-1, t('home.previous'))}
        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className="home-dot"
            aria-label={t('home.show', { name: s.name })}
            aria-current={i === at || undefined}
            onClick={() => {
              show(i);
            }}
          />
        ))}
        {turn(1, t('home.next'))}
      </div>
    </section>
  );
}
