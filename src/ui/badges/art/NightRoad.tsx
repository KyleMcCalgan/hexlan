import { useEffect, useRef, type CSSProperties } from 'react';
import { round, upTo } from './geometry';
import { ROADS, STEPS, type Night } from './night-layout';
import { Wagon } from './parts';
import { C, L } from './prims';
import { TIMES } from './times';

const late = (seconds: number, more: Record<string, string> = {}): CSSProperties => ({
  ...more,
  ['--d' as string]: `${round(seconds)}s`,
});

/** Night over the sea: fifteen roads are laid, lamp after lamp is lit, and the wagon rides home. */
export function NightRoad({
  w,
  h,
  night,
  uid,
  rides,
}: {
  w: number;
  h: number;
  night: Night;
  uid: string;
  /** The wagon is on its way; otherwise it has arrived. */
  rides: boolean;
}) {
  const { way, scale, sea } = night;
  const wagon = useRef<SVGGElement>(null);
  useEffect(() => {
    if (!rides) return;
    // Only this road knows its bends, so they cannot stand in the style sheet.
    const ride = wagon.current?.animate(
      way.map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })),
      { duration: TIMES.ride * 1000, delay: TIMES.road * 1000 + 100, fill: 'both' },
    );
    return () => {
      ride?.cancel();
    };
  }, [rides, way]);
  const [endX, endY] = way[STEPS] ?? [0, 0];
  const [midX, midY] = [w / 2, night.top + night.badge * 0.52];
  return (
    <svg className="ba-night ba-late ba-fade" width={w} height={h} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}ns`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#050f2a" />
          <stop offset="1" stopColor="#2a5596" />
        </linearGradient>
        <linearGradient id={`${uid}nw`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#123f7b" />
          <stop offset="1" stopColor="#061734" />
        </linearGradient>
        <radialGradient id={`${uid}nl`}>
          <stop stopColor="#ffe27a" stopOpacity=".8" />
          <stop offset="1" stopColor="#ffb52e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={w} height={sea + 1} fill={`url(#${uid}ns)`} />
      {[0, 1].map((half) => (
        <g key={half} className={half ? 'ba-loop ba-flame' : undefined}>
          {upTo(23).map((i) => (
            <C
              key={i}
              f="#fff"
              x={(((i * 2 + half) * 197) % 997) * (w / 997)}
              y={(((i * 2 + half) * 71) % 193) * (sea / 200)}
              r={i % 4 ? 1.1 : 1.8}
            />
          ))}
        </g>
      ))}
      <path
        d="M-7 -28a26 26 0 1 0 14 38 22 22 0 0 1 -14 -38z"
        fill="#fff3c4"
        transform={`translate(${w * 0.9} ${sea * 0.2}) scale(${scale * 0.85})`}
      />
      <rect y={sea} width={w} height={h - sea} fill={`url(#${uid}nw)`} />
      {upTo(7).map((i) => (
        <L
          key={i}
          c="#6f9fd6"
          w={2}
          o={0.4}
          d={`M${round((((i * 37) % 90) / 100) * w)} ${round(sea + 16 + ((i * 29) % 80) * 0.01 * (h - sea))}q12 -7 24 0t24 0`}
        />
      ))}
      {upTo(ROADS).map((i) => {
        const piece = way.slice(i * 6, i * 6 + 7);
        const d = `M${piece.map((p) => p.join(' ')).join('L')}`;
        return (
          <g
            key={i}
            className="ba-late ba-lay"
            style={late(TIMES.road + i * TIMES.eachRoad)}
            fill="none"
            strokeLinejoin="round"
          >
            <path
              d={d}
              stroke="#03101f"
              strokeWidth={22 * scale}
              opacity=".45"
              transform={`translate(0 ${5 * scale})`}
            />
            <path d={d} stroke="#4a2a10" strokeWidth={20 * scale} />
            <path
              d={d}
              stroke="#c98a4a"
              strokeWidth={16 * scale}
              strokeDasharray={`${8 * scale} ${1.6 * scale}`}
            />
          </g>
        );
      })}
      {upTo(10).map((i) => {
        const [x, y] = way[5 + i * 8] ?? [0, 0];
        return (
          <g
            key={i}
            className="ba-late ba-fade"
            style={late(TIMES.road + 0.2 + ((5 + i * 8) / STEPS) * TIMES.ride)}
          >
            <g transform={`translate(${x} ${y}) scale(${scale})`}>
              <L c="#04111f" w={2.5} d="M0 -6v-17" />
              <circle cy="-26" r="22" fill={`url(#${uid}nl)`} />
              <C f="#ffe583" y={-26} r={4} s="#3b2500" />
            </g>
          </g>
        );
      })}
      <g ref={wagon} style={{ transform: `translate(${endX}px, ${endY}px)` }}>
        <g transform={`scale(${scale})`}>
          <circle cy="-10" r="34" fill={`url(#${uid}nl)`} />
          <g transform="translate(0 -14) scale(2.7)">
            <Wagon />
          </g>
        </g>
      </g>
      {upTo(20).map((i) => {
        const a = i * 2.4;
        const far = night.badge * (0.6 + ((i * 53) % 50) / 100);
        return (
          <path
            key={i}
            className="ba-spark"
            style={late(TIMES.done + (i % 5) * 0.03, {
              '--x': `${round(Math.cos(a) * far)}px`,
              '--y': `${round(Math.sin(a) * far * 0.8)}px`,
              '--ox': `${midX}px`,
              '--oy': `${round(midY)}px`,
            })}
            d="M0 -9q1.5 7.5 9 9q-7.5 1.5 -9 9q-1.5 -7.5 -9 -9q7.5 -1.5 9 -9z"
            fill={i % 3 ? '#ffe583' : '#fffaf0'}
          />
        );
      })}
    </svg>
  );
}
