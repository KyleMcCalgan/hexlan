import { At, C, L, P } from './prims';

// What the island brings in, a little larger than life. Each stands on 0 0.

export function Brick({ glad = false }: { glad?: boolean }) {
  return (
    <>
      <P f="#d2562b" d="M-9 -9H6V0H-9z" />
      <P f="#f08a5c" d="M-9 -9L-5 -12.5H10L6 -9z" />
      <P f="#9c3515" d="M6 -9L10 -12.5V-3.5L6 0z" />
      {glad && <L c="#ffd9b8" w={1.1} d="M-7 -7h5M-1 -3.5h4" />}
    </>
  );
}

export function Logs() {
  return (
    <>
      {[
        [-6, -3.6],
        [2, -3.6],
        [-2, -10],
      ].map(([x = 0, y = 0]) => (
        <At key={`${x}`} x={x} y={y}>
          <P f="#8c5522" s="#4a2a10" d="M0 -3.6H9V3.6H0z" />
          <C f="#e7c08a" r={3.7} s="#4a2a10" />
          <C f="none" r={1.7} s="#a8713a" w={0.8} />
        </At>
      ))}
    </>
  );
}

export function Sheaf() {
  return (
    <>
      <P
        f="#e8b93c"
        s="#8a6410"
        d="M-3 0H3L2 -7Q9 -12 8 -20Q4 -17 3 -21Q0 -18 -1 -22Q-3 -18 -5 -20Q-8 -14 -2 -7z"
      />
      <L c="#8a6410" w={0.9} d="M0 -8V-17M-1.5 -8L-4 -16M1.5 -8L5 -16" />
      <L c="#b5342a" w={2} d="M-2.6 -6.5H2.6" />
    </>
  );
}

export function Ore() {
  return (
    <>
      <P f="#8b949d" s="#3c4249" d="M-9 0L-7 -8L-1 -11L6 -9L9 0z" />
      <P f="#c3cad1" s="none" d="M-7 -8L-1 -11L1 -5L-5 -3z" />
      <P f="#525b64" s="none" d="M6 -9L9 0H3L1 -5z" />
    </>
  );
}
