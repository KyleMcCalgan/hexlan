import { h } from './text';

/** A few squares that stand for a code. Not a real one: nobody should scan the rulebook. */
const DOTS = [
  [4, 0],
  [6, 1],
  [5, 3],
  [0, 4],
  [2, 5],
  [4, 5],
  [6, 5],
  [8, 4],
  [7, 6],
  [5, 7],
  [4, 8],
  [8, 8],
  [6, 8],
] as const;

function Code({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-3" y="-3" width="42" height="42" rx="2" fill="#fff" />
      {[
        [0, 0],
        [24, 0],
        [0, 24],
      ].map(([a, b]) => (
        <g key={`${a} ${b}`}>
          <rect
            x={(a ?? 0) + 1.5}
            y={(b ?? 0) + 1.5}
            width="9"
            height="9"
            fill="none"
            className="stroke-ink-900"
            strokeWidth="3"
          />
          <rect
            x={(a ?? 0) + 4.5}
            y={(b ?? 0) + 4.5}
            width="3"
            height="3"
            className="fill-ink-900"
          />
        </g>
      ))}
      {DOTS.map(([a, b]) => (
        <rect key={`${a} ${b}`} x={a * 4} y={b * 4} width="4" height="4" className="fill-ink-900" />
      ))}
    </g>
  );
}

function Phone({ x, name, code }: { x: number; name: string; code: boolean }) {
  return (
    <g transform={`translate(${x} 4)`}>
      <rect width="62" height="108" rx="9" className="fill-ink-900" />
      <rect
        x="4"
        y="9"
        width="54"
        height="86"
        rx="3"
        className={code ? 'fill-cream-100' : 'fill-ocean-800'}
      />
      <circle cx="31" cy="101.5" r="3" className="fill-slate-500" />
      {code ? (
        <Code x={13} y={34} />
      ) : (
        <path
          d="M13 42V34h8M41 34h8v8M49 62v8h-8M21 70h-8v-8"
          fill="none"
          className="stroke-gold-300"
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      <text
        x="31"
        y="25"
        textAnchor="middle"
        fontSize="11"
        fontWeight="900"
        className={`font-body ${code ? 'fill-ink-900' : 'fill-cream-50'}`}
      >
        {name}
      </text>
    </g>
  );
}

function Step({ n, text, hostShows }: { n: number; text: string; hostShows: boolean }) {
  return (
    <div className="card-row help-scan">
      <svg viewBox="0 0 190 116">
        <path
          d={hostShows ? 'M120 54L76 42v24z' : 'M70 54L114 42v24z'}
          className="fill-gold-500"
          fillOpacity="0.55"
        />
        <Phone x={6} name={h('connect.host')} code={hostShows} />
        <Phone x={122} name={h('connect.guest')} code={!hostShows} />
      </svg>
      <p>
        <strong>{n}.</strong> {text}
      </p>
    </div>
  );
}

/** The two scans that connect a phone. */
export function Scans() {
  return (
    <div role="img" aria-label={h('connect.picture')} className="help-scans">
      <Step n={1} text={h('connect.scan1')} hostShows />
      <Step n={2} text={h('connect.scan2')} hostShows={false} />
    </div>
  );
}
