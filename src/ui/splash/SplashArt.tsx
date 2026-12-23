import type { ReactNode } from 'react';

/** One sheet of the picture. An element of its own, so that it can move without being drawn again. */
function Layer({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`splash-layer ${className}`}>
      <svg viewBox="0 0 512 512" focusable="false">
        {children}
      </svg>
    </div>
  );
}

/** The app icon (public/icons/icon-512.png) drawn again in its own coordinates, in pieces. All original. */
export function SplashArt() {
  return (
    <div className="splash-art">
      <div className="splash-window">
        <Layer className="splash-sky">
          <path d="M0 0H512V512H0z" fill="#9ec7e2" />
        </Layer>
        <Layer className="splash-island">
          <path
            d="M82 320Q128 250 172 254L254 122Q266 112 278 126Q322 204 362 228Q406 262 440 320z"
            fill="#3f7335"
          />
          <path
            d="M254 122Q266 112 278 126Q304 172 337 208L320 204L316 222L300 200L290 208L278 196L266 214L254 190L238 204L232 196L214 216L216 196L196 202L172 248z"
            fill="#f6eed8"
          />
          <path d="M82 322Q150 240 232 270Q286 290 306 322z" fill="#649a3c" />
          <path d="M190 322Q300 236 372 262Q420 280 440 322z" fill="#8fb24a" />
          <path d="M80 318Q170 308 256 313T434 312V345H80z" fill="#f1dca2" />
        </Layer>
        <Layer className="splash-water">
          <path d="M0 330Q128 326 256 331T512 329V512H0z" fill="#1a5ea8" />
        </Layer>
        <Layer className="splash-wave splash-wave-far">
          <path
            d="M148 362Q180 346 214 359T282 361Q310 350 342 357"
            fill="none"
            stroke="#f6eed8"
            strokeWidth="11"
            strokeLinecap="round"
          />
        </Layer>
        <Layer className="splash-wave splash-wave-near">
          <path
            d="M204 398Q232 381 262 392T322 394Q340 386 352 384"
            fill="none"
            stroke="#f6eed8"
            strokeWidth="11"
            strokeLinecap="round"
          />
        </Layer>
      </div>
      <Layer className="splash-frame">
        <g strokeLinejoin="round">
          <path
            fillRule="evenodd"
            d="M256 38L446 146V370L256 478L66 370V146zM256 70L94 162V354L256 446L418 354V162z"
            fill="#f2ae22"
            stroke="#23492f"
            strokeWidth="9"
          />
          <path d="M446 146V370L256 478V446L418 354V162z" fill="#bd7c10" />
          <path d="M256 38L446 146L418 162L256 70L94 162L66 146z" fill="#fbc02a" />
        </g>
        <g fill="none" stroke="#ffeaa0" strokeWidth="9" strokeLinecap="round">
          <path d="M96 143L132 122" />
          <path d="M340 93L378 114" />
          <path d="M108 381L136 397" />
          <path d="M262 462L282 451" />
        </g>
      </Layer>
    </div>
  );
}
