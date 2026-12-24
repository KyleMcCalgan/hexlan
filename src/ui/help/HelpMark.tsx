/** A question mark in a ring, in the colour of the text around it. */
export function HelpMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="4.4"
      strokeLinecap="round"
    >
      <circle cx="24" cy="24" r="19" />
      <path d="M18 19.5a6 6 0 1 1 9 5.2c-2 1.2-3 2.3-3 4.3" />
      <path d="M24 35v.1" strokeWidth="5.4" />
    </svg>
  );
}
