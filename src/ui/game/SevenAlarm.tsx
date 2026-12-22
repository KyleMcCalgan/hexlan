/**
 * Light around the coast after a 7: two bright streaks run round the island once the dice lie still, and a soft glow
 * stays until the robber has moved. The 3D board fills in the line itself, because it moves with the camera.
 */
export function CoastLight({ line }: { line?: string }) {
  return (
    <g className="coast" data-testid="coast-light" aria-hidden="true">
      <path className="coast-halo" d={line} />
      <path className="coast-line" d={line} />
      {/* pathLength makes the dashes a share of the way round, whatever the size of the island. */}
      <path className="coast-run" pathLength={1} d={line} />
    </g>
  );
}

/** The same warning at the edge of the screen, for whoever has moved the board away. */
export function SevenEdge() {
  return <div className="seven-edge" data-testid="seven" aria-hidden="true" />;
}
