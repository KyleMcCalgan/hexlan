const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
};

/** One die. Null shows a question mark: not rolled yet. */
export function Die({
  value,
  size = 30,
  turn = 0,
}: {
  value: number | null;
  size?: number;
  turn?: number;
}) {
  return (
    <svg viewBox="-24 -24 48 48" width={size} height={size} aria-hidden="true" focusable="false">
      <g transform={`rotate(${turn})`}>
        <rect x="-19" y="-17" width="38" height="38" rx="9" fill="#c9b48c" />
        <rect
          x="-19"
          y="-20"
          width="38"
          height="38"
          rx="9"
          fill="#fffaf0"
          stroke="#a8916a"
          strokeWidth="1"
        />
        {value === null ? (
          <text y="9" textAnchor="middle" fontSize="28" className="font-display" fill="#1f2a33">
            ?
          </text>
        ) : (
          (PIPS[value] ?? []).map(([x, y]) => (
            <circle key={`${x},${y}`} cx={x * 10} cy={y * 10 - 1} r="4" fill="#1f2a33" />
          ))
        )}
      </g>
    </svg>
  );
}

/** The dots of one side of a cube, on a square of 48 around 0,0. */
export function DieDots({ value }: { value: number }) {
  return (PIPS[value] ?? []).map(([x, y]) => (
    <circle key={`${x},${y}`} cx={x * 12} cy={y * 12} r="4.8" fill="#1f2a33" />
  ));
}
