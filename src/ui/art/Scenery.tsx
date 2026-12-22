/** The drawn background of the portrait screens and the leaves beside a ribbon. All original. */

const LEAF = 'M0 0C6 -9 18 -10 25 -3C18 5 7 7 0 0z';

/** Three leaves that stick out from under one end of a ribbon. */
export function Sprig({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 34 40"
      width="26"
      height="31"
      aria-hidden="true"
      focusable="false"
      className={flip ? 'sprig sprig-flip' : 'sprig'}
    >
      <g fill="#6fb53a" stroke="#1b5712" strokeWidth="1.6" strokeLinejoin="round">
        <path d={LEAF} transform="translate(33 24) rotate(222)" />
        <path d={LEAF} transform="translate(33 20) rotate(138)" fill="#4f9a2a" />
        <path d={LEAF} transform="translate(34 21) rotate(180) scale(1.15)" fill="#86c94a" />
      </g>
    </svg>
  );
}

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0L-7 0L0 -17L7 0z" fill="#2f7a34" />
      <path d="M0 0L7 0L0 -17z" fill="#22602b" />
    </g>
  );
}

/** An island with one peak, seen from the sea. */
function Island({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 220 110" aria-hidden="true" focusable="false" className={className}>
      <ellipse cx="116" cy="98" rx="104" ry="10" fill="#8fd0ee" opacity="0.55" />
      <path d="M14 96Q34 80 70 82T150 78T212 94Q170 104 112 103T14 96z" fill="#ecd08c" />
      <path d="M30 91Q48 68 82 72T140 64T204 90Q160 98 112 97T30 91z" fill="#5fa53a" />
      <path d="M72 78L104 34L118 22L130 33L166 80Q118 90 72 78z" fill="#8b6f62" />
      <path d="M118 22L130 33L166 80Q146 86 126 85L121 52z" fill="#6a5249" />
      <path d="M104 34L118 22L130 33L122 40L116 35L110 42z" fill="#d9c9bb" />
      <path d="M62 84Q88 66 112 78T172 82Q120 96 62 84z" fill="#478c30" />
      <Tree x={52} y={86} />
      <Tree x={64} y={90} s={1.2} />
      <Tree x={82} y={88} s={0.9} />
      <Tree x={146} y={89} s={1.1} />
      <Tree x={160} y={86} />
      <Tree x={176} y={90} s={0.9} />
    </svg>
  );
}

function Rock({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 160 80" aria-hidden="true" focusable="false" className={className}>
      <ellipse cx="88" cy="70" rx="80" ry="10" fill="#8fd0ee" opacity="0.5" />
      <path d="M12 68Q40 50 84 52T160 46V80H40Q18 76 12 68z" fill="#ecd08c" />
      <path d="M34 66Q60 44 96 46T160 38V74H60Q40 72 34 66z" fill="#5fa53a" />
      <path d="M66 58L78 28L98 18L118 30L126 56Q96 68 66 58z" fill="#9aa3ab" />
      <path d="M98 18L118 30L126 56Q112 62 98 62L92 36z" fill="#727c86" />
      <Tree x={138} y={60} s={1.2} />
      <Tree x={150} y={64} />
    </svg>
  );
}

function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 90 40" aria-hidden="true" focusable="false" className={className}>
      <path
        d="M10 36a10 10 0 0 1 4-19 15 15 0 0 1 28-6 13 13 0 0 1 22 7 10 10 0 0 1 14 18z"
        fill="#fff"
        opacity="0.85"
      />
    </svg>
  );
}

/** Sky, sea and islands. It stays still while the panel in front of it scrolls. */
export function Backdrop() {
  return (
    <div className="menu-sea sea" aria-hidden="true">
      <div className="menu-sky">
        <Cloud className="menu-cloud" />
        <Island className="menu-island" />
        <Island className="menu-island-far" />
      </div>
      <Rock className="menu-rock" />
    </div>
  );
}
