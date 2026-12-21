import { encode } from 'uqr';

interface QrCodeProps {
  text: string;
  label: string;
  /** Fill as much of the screen as the code can use. */
  large?: boolean;
}

/** A QR code as an SVG (black on white with a quiet zone, so any camera can read it). */
export function QrCode({ text, label, large = false }: QrCodeProps) {
  const { data } = encode(text, { ecc: 'L', border: 2 });
  const size = data.length;
  let path = '';
  data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) path += `M${x} ${y}h1v1h-1z`;
    });
  });
  return (
    <svg
      role="img"
      aria-label={label}
      data-testid="qr-code"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={
        large ? 'h-auto w-full max-w-[min(92vw,70vh)]' : 'w-full max-w-sm border border-ink-900/20'
      }
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  );
}
