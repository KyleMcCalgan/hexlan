interface NumberTokenProps {
  /** '?' for a number that nobody has found yet (D-129). */
  value: number | '?';
  x: number;
  y: number;
  /** Hex size (centre to corner); the token scales with it. */
  size: number;
  /** The robber stands on it: the number moves to the near edge, where it can still be read. */
  robbed?: boolean;
}

/** A round cream card like the tokens of the 3D board. 6 and 8 are red, heavier and ringed; dots show the chance. */
export function NumberToken({ value, x, y, size, robbed = false }: NumberTokenProps) {
  const red = value === 6 || value === 8;
  const pips = value === '?' ? 0 : 6 - Math.abs(7 - value);
  const r = size * 0.36;
  const gap = r * 0.23;
  const paint = red ? 'fill-berry-500' : 'fill-ink-900';
  return (
    <g data-testid={`token-${String(value)}`} transform={`translate(${x} ${y})`}>
      {/* The edge of the card, seen as the ground is: from above and a little from the front. */}
      <circle cy={r * 0.14} r={r} className="fill-slate-300 stroke-ink-900" strokeWidth="0.8" />
      <circle r={r} className="fill-cream-50 stroke-ink-900" strokeWidth="0.6" />
      <circle
        r={r * 0.85}
        className={red ? 'fill-none stroke-berry-500' : 'fill-none stroke-slate-300'}
        strokeWidth={red ? r * 0.09 : r * 0.05}
      />
      <g
        data-robbed={robbed}
        transform={robbed ? `translate(0 ${r * 0.58}) scale(0.56)` : undefined}
      >
        <text
          y={r * (value === '?' ? 0.38 : 0.2)}
          textAnchor="middle"
          className={`font-display ${paint}`}
          fontWeight="900"
          fontSize={r * 1.06}
        >
          {value}
        </text>
        {Array.from({ length: pips }, (_, i) => (
          <circle
            key={i}
            cx={(i - (pips - 1) / 2) * gap}
            cy={r * 0.48}
            r={r * 0.085}
            className={paint}
          />
        ))}
      </g>
    </g>
  );
}
