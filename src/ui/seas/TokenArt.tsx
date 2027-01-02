/** A trade token: a round coin with two arrows that pass each other. */
export function TokenArt({ size = 24 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className="token-art"
    >
      <circle cx="24" cy="25.5" r="20" className="token-rim" />
      <circle cx="24" cy="22.5" r="20" className="token-face" />
      <circle cx="24" cy="22.5" r="15.5" className="token-ring" />
      <path d="M14 19h15v-5l7 7-7 7v-5" className="token-mark" transform="translate(0 -3)" />
      <path d="M34 26H19v-5l-7 7 7 7v-5" className="token-mark" transform="translate(0 -2)" />
    </svg>
  );
}
