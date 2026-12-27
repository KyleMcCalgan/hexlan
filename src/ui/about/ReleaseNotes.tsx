import { useState } from 'react';
import { Art } from '../art';
import { NotePictureOf } from './pictures';
import { RELEASES, everyoneUpdates, noteKey, type Release } from './releases';
import { a, dayText } from './text';

/** The release notes: every release is a stop on one sea route, the newest first and open. */
export function ReleaseNotes({ current }: { current: string | undefined }) {
  const releases: readonly Release[] = RELEASES;
  return (
    <section className="about-sea sea" aria-labelledby="about-news">
      <div className="about-start">
        <Boat />
        <h2 id="about-news">{a('news')}</h2>
      </div>
      <ol>
        {releases.map((release, i) => (
          <Stop
            key={release.version}
            release={release}
            before={releases[i + 1]}
            current={release.version === current}
            startOpen={i === 0}
          />
        ))}
      </ol>
    </section>
  );
}

function Stop({
  release,
  before,
  current,
  startOpen,
}: {
  release: Release;
  /** The release before it in time, below it on the page. */
  before: Release | undefined;
  current: boolean;
  startOpen: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const { version, date, picture, notes } = release;
  const id = `about-${version.replaceAll('.', '-')}`;
  const everyone = everyoneUpdates(release, before);
  return (
    <li className="about-stop" data-testid={`release-${version}`}>
      <Route />
      <div className="card-row about-card">
        <h3>
          <button
            type="button"
            className="about-head"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => {
              setOpen(!open);
            }}
          >
            <span className="about-mark">
              <NotePictureOf name={picture} size={30} />
            </span>
            <span className="about-names">
              <span className="about-title">{a(noteKey(version, 'title'))}</span>
              <span className="about-when">
                <b>{version}</b> <time dateTime={date}>{dayText(date)}</time>
              </span>
              {current ? (
                <span className="about-chip about-chip-current">{a('current')}</span>
              ) : null}
              {everyone ? (
                <span className="about-chip about-chip-everyone">
                  <Phones />
                  {a('everyone')}
                </span>
              ) : null}
              {before === undefined ? <span className="about-chip">{a('first')}</span> : null}
            </span>
            <Art name="chevron" size={18} className="about-turn" />
          </button>
        </h3>
        <div id={id} className="about-body" hidden={!open}>
          <ul>
            {notes.map((note) => (
              <li key={note.id}>
                <NotePictureOf name={note.picture} size={32} />
                <span>{a(noteKey(version, note.id))}</span>
              </li>
            ))}
          </ul>
          {before === undefined ? null : (
            <p className="about-fits">
              {everyone ? a('everyoneWhy') : a('together', { version: before.version })}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

/** The way from one stop to the next. */
function Route() {
  return (
    <svg viewBox="0 0 60 34" className="about-route" aria-hidden="true" focusable="false">
      <path d="M30 3C52 11 8 21 30 31" />
    </svg>
  );
}

/** Two phones side by side. */
function Phones() {
  return (
    <svg viewBox="0 0 22 20" width="14" height="13" aria-hidden="true" focusable="false">
      <path
        d="M2 2h7v16H2zM13 2h7v16h-7z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Boat() {
  return (
    <svg viewBox="0 0 60 52" className="about-boat" aria-hidden="true" focusable="false">
      <g className="about-hull" strokeLinejoin="round">
        <path d="M29 4V36" stroke="#6b3d17" strokeWidth="3" strokeLinecap="round" />
        <path d="M32 6Q50 16 49 32H32z" fill="#fffaf0" stroke="#07343a" strokeWidth="1.800" />
        <path d="M26 11Q14 20 12 32H26z" fill="#fbc02a" stroke="#07343a" strokeWidth="1.800" />
        <path d="M7 36H53L46 47H15z" fill="#c98a4a" stroke="#07343a" strokeWidth="2" />
        <path d="M9.500 40H50.500" stroke="#8c5522" strokeWidth="2" />
      </g>
      <path
        d="M2 47Q8 43 14 47T26 47T38 47T50 47T58 46"
        fill="none"
        stroke="#fffaf0"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
