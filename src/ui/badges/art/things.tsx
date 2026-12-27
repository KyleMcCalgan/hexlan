import { C, L, P } from './prims';

/** Too good for whoever wears it. Sits on 0 0. */
export function Crown() {
  return (
    <>
      <P f="#fbc02a" s="#7a4a00" d="M-7 0L-8.5 -8L-4 -4.5L0 -10L4 -4.5L8.5 -8L7 0z" />
      <C f="#e2502b" y={-2.4} r={1.3} />
      <C f="#fff6d0" x={-8.5} y={-8.4} r={1.2} s="#7a4a00" w={0.6} />
      <C f="#fff6d0" y={-10.4} r={1.2} s="#7a4a00" w={0.6} />
      <C f="#fff6d0" x={8.5} y={-8.4} r={1.2} s="#7a4a00" w={0.6} />
    </>
  );
}

/** A bread roll. */
export function Bun() {
  return (
    <>
      <C f="#d9903a" r={13} ry={11.5} s="#7a4410" w={1.1} />
      <P f="#f0b45e" s="none" d="M-11.5 -2C-10 -12 9 -13 11.5 -3C6 -7 -5 -7 -11.5 -2z" />
      <L c="#fbe0ad" w={2.2} d="M-7 -4L-4 3M-1 -6L2 2M5 -5L8 1" />
      <L c="#9c5a17" w={0.8} d="M-8.5 -3L-5.5 4M-2.5 -5.5L.5 3M3.5 -5L6.5 2" />
    </>
  );
}
