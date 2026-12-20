interface NumberTokenProps {
  value: number;
  x: number;
  y: number;
  /** Hex size (centre to corner); the token scales with it. */
  size: number;
}

/** Stamped numeral with a fine ring and probability pips. 6 and 8 get a heavier weight and a double ring. */
export function NumberToken({ value, x, y, size }: NumberTokenProps) {
  const red = value === 6 || value === 8;
  const pips = 6 - Math.abs(7 - value);
  const r = size * 0.4;
  const pipGap = size * 0.1;
  const pipStart = x - ((pips - 1) * pipGap) / 2;
  return (
    <g data-testid={`token-${String(value)}`}>
      <circle
        cx={x}
        cy={y}
        r={r}
        className="fill-paper-50 stroke-ink-900"
        strokeWidth="1"
        strokeOpacity="0.7"
      />
      <circle
        cx={x}
        cy={y}
        r={r * 0.84}
        className="fill-none stroke-ink-900"
        strokeWidth="0.6"
        strokeOpacity="0.3"
      />
      {red ? (
        <circle
          cx={x}
          cy={y}
          r={r * 0.7}
          className="fill-none stroke-bad"
          strokeWidth="0.8"
          strokeOpacity="0.8"
        />
      ) : null}
      <text
        x={x}
        y={y - size * 0.02}
        textAnchor="middle"
        dominantBaseline="central"
        className={red ? 'fill-bad font-display' : 'fill-ink-900 font-display'}
        fontWeight={red ? 800 : 500}
        fontSize={size * 0.4}
      >
        {value}
      </text>
      {Array.from({ length: pips }, (_, i) => (
        <circle
          key={i}
          cx={pipStart + i * pipGap}
          cy={y + size * 0.23}
          r={size * 0.028}
          className={red ? 'fill-bad' : 'fill-ink-700'}
        />
      ))}
    </g>
  );
}
