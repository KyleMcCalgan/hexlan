import type { ReactNode } from 'react';
import { Art, Die } from '../art';
import mapsPicture from './pictures/maps.webp';
import tilePicture from './pictures/maps-tile.webp';
import playPicture from './pictures/play.webp';
import replaysPicture from './pictures/replays.webp';

type Scene = 'play' | 'maps' | 'replays';

/** An island of the 3D board, photographed (tools/make-home-pictures.mjs). */
function Isle({ src, children }: { src: string; children?: ReactNode }) {
  return (
    <span className="home-isle">
      <img src={src} alt="" width={840} height={640} decoding="async" draggable={false} />
      {children}
    </span>
  );
}

function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 90 40" className={`home-cloud ${className}`} focusable="false">
      <path
        d="M10 36a10 10 0 0 1 4-19 15 15 0 0 1 28-6 13 13 0 0 1 22 7 10 10 0 0 1 14 18z"
        fill="currentColor"
      />
    </svg>
  );
}

function Compass() {
  return (
    <svg viewBox="-32 -32 64 64" className="home-compass" focusable="false">
      <circle r="29" fill="#fffaf0" stroke="#07343a" strokeWidth="5" />
      <circle r="27" fill="none" stroke="#fbc02a" strokeWidth="4" />
      <path d="M-19 0L0 -5L19 0L0 5z" fill="#c9b48c" />
      <g transform="rotate(24)">
        <path d="M0 -21L7 0H-7z" fill="#c22d1a" />
        <path d="M0 21L7 0H-7z" fill="#14716f" />
      </g>
      <circle r="3.500" fill="#fffaf0" stroke="#07343a" strokeWidth="2" />
    </svg>
  );
}

const SCENES: Record<Scene, ReactNode> = {
  play: (
    <>
      <Cloud className="home-cloud-a" />
      <Cloud className="home-cloud-b" />
      <Isle src={playPicture} />
      <span className="home-dice">
        <Die value={6} size={64} turn={-14} />
        <Die value={2} size={64} turn={12} />
      </span>
    </>
  ),
  maps: (
    <>
      <Cloud className="home-cloud-b" />
      <Isle src={mapsPicture}>
        <img
          src={tilePicture}
          alt=""
          width={340}
          height={300}
          decoding="async"
          draggable={false}
          className="home-tile"
        />
      </Isle>
      <Compass />
    </>
  ),
  replays: (
    <>
      <Cloud className="home-cloud-a" />
      <Isle src={replaysPicture} />
      <Art name="trophy" size={78} className="home-trophy" />
      <Art name="replay" size={78} className="home-again" />
    </>
  ),
};

/** One of the three large cards: a scene of its own, and where it leads. */
export function HomeCard({
  scene,
  title,
  about,
  popup = false,
  onOpen,
}: {
  scene: Scene;
  title: string;
  about: string;
  /** It opens a menu over this screen instead of another screen. */
  popup?: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className="home-card"
      data-scene={scene}
      data-testid={`home-${scene}`}
      aria-haspopup={popup ? 'dialog' : undefined}
      onClick={onOpen}
    >
      <span className="home-scene" aria-hidden="true">
        {SCENES[scene]}
      </span>
      <span className="home-plate">
        <span className="flex min-w-0 grow flex-col text-left">
          <span className="home-title">{title}</span>
          <span className="home-about">{about}</span>
        </span>
        <Art name="chevron" size={24} />
      </span>
    </button>
  );
}
