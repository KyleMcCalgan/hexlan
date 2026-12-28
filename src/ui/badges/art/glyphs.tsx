import type { ReactNode } from 'react';
import type { BadgeId } from '@/badges';
import { Brick, Logs, Sheaf } from './goods';
import {
  BLUE,
  BanditHead,
  Card,
  Cup,
  Die,
  Face,
  House,
  LEAF,
  PINK,
  Palm,
  Pawn,
  RED,
  SAND,
  Sheep,
  Wheel,
} from './parts';
import { At, C, L, P } from './prims';
import { Bun, Crown } from './things';

// Every badge in a few big shapes, for 28 to 56 px. One thing each, as large as it goes, with a thick dark edge.

const INK = '#1f2a33';

/** The badge of the hidden game depends on who flew it: `flierGlyph`. */
export const GLYPHS: Readonly<Record<Exclude<BadgeId, 'when-sheep-fly'>, ReactNode>> = {
  'lucky-seven': (
    <>
      <At y={10} s={1.55}>
        <P f="#5b4a8a" s="#231a40" w={1.4} d="M-17 20C-17 6 -11 -4 0 -4S17 6 17 20z" />
        <BanditHead />
      </At>
      <At x={-15} y={24} s={1.25} r={-10}>
        <Die n={3} />
      </At>
      <At x={15} y={24} s={1.25} r={10}>
        <Die n={4} />
      </At>
    </>
  ),
  'dice-owe-me': (
    <>
      <P
        f="#fffaf0"
        s={INK}
        w={2}
        d="M-20 16Q-38 14 -37 29Q-27 34 -17 24zM20 16Q38 14 37 29Q27 34 17 24z"
      />
      <rect
        x="-23"
        y="-31"
        width="46"
        height="66"
        rx="10"
        fill="#3a78b8"
        stroke={INK}
        strokeWidth="2.4"
      />
      <rect
        x="-23"
        y="-31"
        width="46"
        height="45"
        rx="10"
        fill="#fffaf0"
        stroke={INK}
        strokeWidth="2.4"
      />
      <Face mood="sad" y={-8} s={3} />
    </>
  ),
  'against-the-odds': (
    <>
      <P
        f="#1f7fc4"
        s="#0e3f70"
        w={2}
        d="M-39 22C-30 18 -26 -2 0 -2C22 -2 36 10 28 24C22 12 8 14 10 24C12 32 20 33 26 31L0 45z"
      />
      <L c="#fffaf0" w={5} d="M-14 1C-2 -3 24 0 29 14" />
      <g transform="rotate(-12)">
        <P f="#a8713a" s={INK} w={2} d="M-26 -9H14V-1H-26z" />
        <At x={-3} y={-24} s={2.7}>
          <Card f="#e2502b" />
        </At>
        <At x={-18} y={-8} s={0.95}>
          <Pawn c={BLUE} mood="grin" />
        </At>
      </g>
    </>
  ),
  'harvest-festival': (
    <>
      <At x={-13} y={-1} s={1.5}>
        <Sheaf />
      </At>
      <At x={15} y={0} s={1.7}>
        <Logs />
      </At>
      <At x={2} y={-16} s={1.6}>
        <Sheep />
      </At>
      <At x={0} y={6} s={1.5}>
        <Brick />
      </At>
      <P f="#b5713a" s={INK} w={2.4} d="M-36 2H36L31 23H-31z" />
      <Wheel x={-19} y={26} r={10} />
      <Wheel x={19} y={26} r={10} />
    </>
  ),
  'light-fingers': (
    <>
      <L c="#6b3d17" w={3} d="M0 -46V-20" />
      <P
        f="#5b4a8a"
        s="#231a40"
        w={2}
        d="M-8 -34H8C22 -26 20 -12 14 -2H-14C-20 -12 -22 -26 -8 -34z"
      />
      <At x={-27} y={16} s={2.1} r={-20}>
        <Card f="#e2502b" />
      </At>
      <At x={27} y={16} s={2.1} r={20}>
        <Card f="#e6c96a" />
      </At>
      <L c="#231a40" w={9} d="M-13 -14C-27 -14 -30 -4 -27 6M13 -14C27 -14 30 -4 27 6" />
      <L c="#8b78c4" w={5} d="M-13 -14C-27 -14 -30 -4 -27 6M13 -14C27 -14 30 -4 27 6" />
      <At y={-7} s={1.45} r={180}>
        <BanditHead />
      </At>
    </>
  ),
  'robbers-favourite': (
    <>
      <L c="#5b3a18" w={4} d="M28 38V-20" />
      <L c="#1c6f7c" w={8} d="M-32 8Q-20 30 28 26" />
      <P f="#5b4a8a" s="#231a40" w={2} d="M-24 14Q-6 -4 28 18L26 25Q-8 32 -24 14z" />
      <At x={-15} y={18} s={1.3} r={-14}>
        <BanditHead mood="calm" />
      </At>
      <P f="#e2502b" s="#5c1706" w={2.2} d="M-36 -14C-32 -48 36 -50 40 -14z" />
      <path
        d="M-16 -15C-15 -32 -8 -39 1 -40.500V-15zM18 -15C18 -30 12 -39 1 -40.500C22 -40 30 -30 32 -15z"
        fill="#fffaf0"
      />
    </>
  ),
  'should-have-spent-it': (
    <>
      <At x={-25} y={0} s={2.1} r={-32}>
        <Card f="#e2502b" />
      </At>
      <At x={25} y={0} s={2.1} r={32}>
        <Card f="#3f8a45" />
      </At>
      <P
        f="#9aa3ab"
        s={INK}
        w={2.2}
        d="M-20 -12L-22 -37L-5 -28H5L22 -37L20 -12Q18 8 0 9T-20 -12z"
      />
      <P f="#fffaf0" s="none" d="M-17 -17Q-8 -24 0 -16Q8 -24 17 -17Q15 5 0 6Q-15 5 -17 -17z" />
      <P
        f={INK}
        s="none"
        d="M-19 -8Q-14 -20 -4 -15Q-2 -7 -8 -3Q-14 -2 -19 -8zM19 -8Q14 -20 4 -15Q2 -7 8 -3Q14 -2 19 -8z"
      />
      <C f="#fff" x={-9} y={-10} r={3.2} />
      <C f="#fff" x={9} y={-10} r={3.2} />
      <C f={INK} y={-2} r={3.4} ry={2.4} />
      <P f="#8b949d" s={INK} w={2.4} d="M-22 8H22L18 42H-18z" />
      <L c="#4a525a" w={2.4} d="M-10 15L-9 36M0 15V36M10 15L9 36" />
      <P f="#c3cad1" s={INK} w={2.2} d="M-25 4H25V11H-25z" />
    </>
  ),
  'at-ease-general': (
    <>
      <P f="#e2502b" s="#5c1706" w={2.2} d="M0 -30C4 -50 34 -44 33 -18C27 -30 16 -30 8 -25z" />
      <P f="#c3cad1" s={INK} w={2.4} d="M-26 26C-30 -14 -16 -32 0 -32S30 -14 26 26Q0 40 -26 26z" />
      <P f={SAND.f} s={INK} w={2.2} d="M-18 -4Q0 -10 18 -4Q18 24 0 26Q-18 24 -18 -4z" />
      <Face mood="asleep" y={9} s={2.6} />
      <P f="#8b949d" s={INK} w={2.2} d="M-26 -4Q0 -26 26 -4L23 2Q0 -12 -23 2z" />
      <L c="#1f2a33" w={3} d="M-38 -14h8l-8 8h8" />
    </>
  ),
  'four-sheep': (
    <>
      {[28, 14, 0, -14].map((y, i) => (
        <At key={y} x={i % 2 ? 1 : -4} y={y - 1} s={1.75}>
          <Sheep legs={i === 0} />
        </At>
      ))}
    </>
  ),
  'lets-make-a-deal': (
    <>
      <L c={RED.s} w={25} d="M-36 10L-10 0" />
      <L c={BLUE.s} w={25} d="M36 10L10 0" />
      <L c={RED.f} w={20} d="M-36 10L-10 0" />
      <L c={BLUE.f} w={20} d="M36 10L10 0" />
      <P f="#8fb0ff" s={BLUE.s} w={2.2} d="M20 -14L2 -16Q-10 -12 -13 0L-8 7L0 2L14 12z" />
      <P
        f="#ff9a78"
        s={RED.s}
        w={2.2}
        d="M-20 -12L-6 -15L16 -3Q20 4 13 6Q14 13 7 12Q5 18 -2 15Q-8 18 -11 11L-22 10z"
      />
      <L c={RED.s} w={2} d="M13 6L4 0M7 12L-1 5M-2 15L-7 9" />
      <L c="#fbc02a" w={4} d="M0 -25V-36M-14 -23L-20 -31M14 -23L20 -31" />
    </>
  ),
  'no-takers': (
    <>
      <L c={INK} w={6} d="M-30 34V-14M30 34V-14" />
      <At y={24} s={1.75}>
        <Pawn c={LEAF} mood="sad" />
      </At>
      <P f="#b5713a" s={INK} w={2.4} d="M-36 16H36V25H30V37H-30V25H-36z" />
      {[-1.5, -0.5, 0.5, 1.5].map((i) => (
        <path
          key={i}
          d={`M${i * 15 - 7.5} -38L${i * 19 - 9.5} -16a9.5 8 0 0 0 19 0L${i * 15 + 7.5} -38z`}
          fill={i === -1.5 || i === 0.5 ? '#c2412a' : '#fffaf0'}
          stroke={INK}
          strokeWidth="2"
        />
      ))}
    </>
  ),
  'long-way-home': (
    <>
      <P f="#7d6156" s={INK} w={2.2} d="M-26 10L-6 -40L8 -22L26 10z" />
      <P f="#fffaf0" s="none" d="M-13 -21L-6 -39L7 -22L0 -14L-5 -21z" />
      <L c="#7a4a22" w={11} d="M-8 32C-46 28 -34 4 0 4S46 28 10 32" />
      <L c="#f7dca6" w={7} d="M-8 32C-46 28 -34 4 0 4S46 28 10 32" />
      <At x={-11} y={35} s={1.5}>
        <House roof="#c2412a" />
      </At>
      <At x={11} y={35} s={1.5}>
        <House roof="#2f62d8" />
      </At>
    </>
  ),
  'city-planner': (
    <>
      <P f="#f1f5ff" s={INK} w={2.2} d="M-34 32V4H-12V32zM12 32V-2H34V32z" />
      <P f="#2f62d8" s={INK} w={2.2} d="M-37 4L-23 -14L-9 4z" />
      <P f="#1f8f8a" s={INK} w={2.2} d="M9 -2L23 -20L37 -2z" />
      <P f="#fffaf0" s={INK} w={2.2} d="M-12 38V-12H12V38z" />
      <P f="#c2412a" s={INK} w={2.2} d="M-16 -12L0 -40L16 -12z" />
      <path
        d="M-7 -5h5v7h-5zM2 -5h5v7h-5zM-7 9h5v7h-5zM2 9h5v7h-5zM-27 12h7v8h-7zM20 6h7v8h-7z"
        fill="#e8a50c"
      />
      <P f="#7a4a22" s="none" d="M-5 38V25H5V38z" />
    </>
  ),
  'mine-now': (
    <>
      <L c="#fffaf0" w={4} d="M-36 10H-24M-33 20H-20" />
      <L c={BLUE.s} w={16} d="M36 36L18 24L9 18" />
      <L c={BLUE.f} w={11} d="M36 36L18 24L9 18" />
      <At y={26} s={2.35}>
        <Cup />
      </At>
      <P f="#8fb0ff" s={BLUE.s} w={2.2} d="M14 22L-4 21Q-10 17 -7 12Q-9 6 -3 5Q8 2 18 13z" />
      <L c={BLUE.s} w={1.8} d="M-7 12H2M-6 17H3" />
    </>
  ),
  'island-maker': (
    <>
      <path d="M-39.8 -22L0 -45L39.8 -22V23L0 45L-39.8 23z" fill="#2b8fdb" />
      <P
        f="#7ab558"
        s="#ffe9b0"
        w={4.5}
        d="M-32 0C-32 -12 -24 -14 -20 -12C-16 -24 0 -22 2 -14C8 -24 26 -18 22 -6C20 0 14 2 10 0C10 8 6 11 4 12V24H-4V15H-14V24H-22V12Q-31 10 -32 0z"
      />
      <C f="#f7dca6" x={16} y={-7} r={6.5} />
      <C f={INK} x={17} y={-8} r={2} />
      <P f="#7d6156" s="none" d="M-20 6L-11 -9L-2 6z" />
      <g transform="translate(6 24) rotate(42) scale(1.25)">
        <P f="#f2cfa6" s={INK} w={2} d="M0 0L-7 -14H7z" />
        <P f={INK} s="none" d="M0 0L-3 -6H3z" />
        <P f="#fbc02a" s={INK} w={2} d="M-7 -14H7V-40H-7z" />
        <P f="#f08aa0" s={INK} w={2} d="M-7 -40H7V-48H-7z" />
      </g>
    </>
  ),
  'king-of-the-hill': (
    <>
      <P f="#7d6156" s={INK} w={2.2} d="M-32 32C-20 24 -22 8 -17 -2H17C22 8 20 24 32 32L0 44z" />
      <P
        f="#7ab558"
        s="#2f6b1c"
        w={2}
        d="M-23 0Q-18 -9 0 -9T23 0Q18 8 13 3Q8 12 2 4Q-6 12 -11 3Q-18 8 -23 0z"
      />
      <At y={-9} s={2.7}>
        <Crown />
      </At>
    </>
  ),
  'on-a-roll': (
    <>
      <L c="#fffaf0" w={4} d="M-37 -8H-24M-38 4H-28" />
      <At x={4} y={-2} s={1.45} r={-6}>
        <Pawn c={PINK} mood="grin" arms="M-5 -7L-15 -12M5 -7L15 -13" />
      </At>
      <At x={3} y={17} s={2} r={26}>
        <Bun />
      </At>
    </>
  ),
  'up-my-sleeve': (
    <>
      <path d="M-39.8 -22L0 -45L39.8 -22V23L0 45L-39.8 23z" fill="#8a2f5f" />
      <At x={13} y={-17} s={2.5} r={14}>
        <Card f="#e8a50c" />
      </At>
      <At x={-9} y={-16} s={2} r={-14}>
        <Card f="#e2502b" />
      </At>
      <P f="#1f3f8f" s={INK} w={2.4} d="M-39 14L-17 -4L10 22L-8 40z" />
      <P f="#fffaf0" s={INK} w={2.2} d="M-20 -3L-11 -11L17 16L8 25z" />
      <P f="#fffaf0" s={INK} w={2.2} d="M-5 -4Q4 -16 14 -10Q27 -13 27 -3Q32 4 25 8Q22 16 11 11z" />
      <L c={INK} w={1.8} d="M15 -3L27 -2M14 4L25 7" />
    </>
  ),
  'back-from-the-dead': (
    <>
      <P f="#a4adb5" s={INK} w={2.4} d="M-34 32V-12C-34 -38 2 -38 2 -12V32z" />
      <Face mood="gasp" x={-16} y={-8} s={2.6} />
      <L c={LEAF.s} w={13} d="M19 32L23 -6" />
      <L c={LEAF.f} w={8.5} d="M19 32L23 -6" />
      <C f={LEAF.f} x={23} y={-9} r={8} s={LEAF.s} w={2.2} />
      <L c={LEAF.s} w={2.4} d="M17 -14L15 -21M23 -17V-25M29 -14L32 -20" />
      <P f="#6b4a2a" s="#3a2412" w={2.2} d="M-38 26Q-14 20 2 30Q14 20 38 24L0 45z" />
    </>
  ),
  'home-before-supper': (
    <>
      <L c="#fffaf0" w={5.5} d="M-10 -14q-7 -7 0 -13t0 -12M9 -14q-7 -7 0 -13t0 -12" />
      <L c={INK} w={6} d="M-24 10H-34V20H-24M24 10H34V20H24" />
      <P f="#5a6771" s={INK} w={2.4} d="M-26 2H26L23 32Q0 42 -23 32z" />
      <P f="#8b949d" s="none" d="M-21 8H-13L-11 34L-18 31z" />
      <P f="#e0862a" s={INK} w={2.4} d="M-28 1Q0 -12 28 1Q0 11 -28 1z" />
      <C f="#e2502b" x={-9} r={4} ry={2.4} />
      <C f="#6fc04a" x={6} y={2} r={4} ry={2.2} />
    </>
  ),
  landslide: (
    <>
      <P f="#7d6156" s={INK} w={2.2} d="M39.8 -22L26 -28L6 4L-38 24L0 45L39.8 23z" />
      <At x={-6} y={-6} s={1.35} r={-8}>
        <Pawn c={BLUE} mood="grin" arms="M-5 -8L-14 -15M5 -8L14 -16" />
      </At>
      <P f="#b0917f" s={INK} w={2.4} d="M-26 6L-18 -10L6 -13L18 -3L20 12L6 24L-18 21z" />
      <P f="#d3b8a8" s="none" d="M-22 4L-16 -7L4 -10L-2 0z" />
      <P
        f="#8b6f62"
        s={INK}
        w={2.2}
        d="M14 28L20 16L33 18L36 26L24 36zM-34 26L-28 18L-18 22L-19 33L-26 32z"
      />
    </>
  ),
  'photo-finish': (
    <>
      <L c={INK} w={4} d="M27 36V-36" />
      <P f="#fffaf0" s={INK} w={2} d="M27 -36H-9V-12H27z" />
      <path
        d="M-9 -36H3V-28H15V-36H27V-28H15V-20H27V-12H15V-20H3V-12H-9V-20H3V-28H-9z"
        fill={INK}
      />
      <At x={-5} y={33} s={2.05}>
        <P
          f="#f0d29a"
          s="#6b4415"
          w={1.2}
          d="M-15 0Q-12 -4 -4 -4H4Q6 -6 6 -11Q8 -16 13 -14Q17 -11 15 -5Q13 0 7 0z"
        />
        <C f="#fff" x={9} y={-12} r={2.2} s="#6b4415" />
        <C f={INK} x={9.7} y={-12} r={1.1} />
        <C f="#d0409a" x={-4} y={-9.5} r={9} s={INK} w={1.2} />
        <L c="#fff" w={1.8} o={0.7} d="M-4 -9.5q2.5 -2 3 1t-4 3.5q-5 -.5 -4.5 -5.5t6 -5" />
      </At>
    </>
  ),
  'one-turn-away': (
    <>
      <path d="M-39.8 12H39.8V23L0 46L-39.8 23z" fill="#1f6fb0" />
      <At x={-21} y={12} s={1.5}>
        <Pawn c={RED} mood="sad" arms="M5 -9L13 -12" />
      </At>
      <At x={23} y={12} s={1.45}>
        <Cup />
      </At>
      <P f="#c98a4a" s={INK} w={2.4} d="M-38 11H-8V20H-38zM11 11H38V20H11z" />
      <L c={INK} w={5} d="M-13 21V36M16 21V34M-29 21V27" />
      <L c="#fffaf0" w={3.4} dash="1 6" d="M-3 15.500H8" />
    </>
  ),
  'hotspot-hero': (
    <>
      <path d="M-39.8 12H39.8V23L0 46L-39.8 23z" fill="#1f6fb0" />
      <L
        c="#fffaf0"
        w={5}
        d="M-20 -32a14 14 0 0 0 0 20M20 -32a14 14 0 0 1 0 20M-30 -38a24 24 0 0 0 0 32M30 -38a24 24 0 0 1 0 32"
      />
      <P f="#ffe583" s={INK} w={2.2} d="M-9 -26V-34Q0 -46 9 -34V-26z" />
      <rect
        x="-17"
        y="-26"
        width="34"
        height="64"
        rx="7"
        fill="#c2412a"
        stroke={INK}
        strokeWidth="2.6"
      />
      <path d="M-15.700 -8H15.700V4H-15.700zM-15.700 18H15.700V28H-15.700z" fill="#fffaf0" />
      <rect x="-11.500" y="-19" width="23" height="50" rx="3" fill="#07343a" />
      <C f="#fff" x={-5} y={-3} r={2.8} />
      <C f="#fff" x={5} y={-3} r={2.8} />
      <L c="#fff" w={2.6} d="M-5.500 6q5.500 5 11 0" />
      <P f="#ffd968" s="none" d="M0 14l6 3.500v7L0 28l-6 -3.500v-7z" />
    </>
  ),
  'quick-hands': (
    <>
      {[INK, '#f0785a'].map((c, i) => (
        <L
          key={c}
          c={c}
          w={i ? 8 : 12.5}
          d="M-14 14C-34 18 -36 -2 -30 -14M14 14C34 18 36 -2 30 -14M-10 20C-16 34 -28 32 -34 26M10 20C16 34 28 32 34 26M-4 22V36M5 22V36"
        />
      ))}
      <P f="#f0785a" s={INK} w={2.4} d="M-20 20C-30 -10 -26 -36 0 -36S30 -10 20 20Q0 32 -20 20z" />
      <Face mood="grin" s={3} y={-2} />
      <At x={30} y={-20} s={1.8} r={16}>
        <Card f="#fbc02a" />
      </At>
      <P
        f="#fff"
        s={INK}
        w={2}
        d="M-38 -33H-22Q-22 -23 -28 -20Q-22 -17 -22 -7H-38Q-38 -17 -32 -20Q-38 -23 -38 -33z"
      />
      <P f="#e8a50c" s="none" d="M-36 -28H-24L-30 -21zM-36 -9Q-30 -17 -24 -9z" />
    </>
  ),
  'old-rivals': (
    <>
      <At x={-20} y={34} s={2}>
        <Pawn c={RED} mood="cross" />
      </At>
      <At x={20} y={34} s={2}>
        <Pawn c={BLUE} mood="cross" />
      </At>
      <L c="#fbc02a" w={4.5} d="M2 -36L-4 -23H4L-2 -10" />
    </>
  ),
  outsmarted: (
    <>
      <L c={INK} w={5} d="M0 -22L6 -25L-6 -29L6 -33L0 -37" />
      <L c="#c3cad1" w={2.4} d="M0 -22L6 -25L-6 -29L6 -33L0 -37" />
      <P f="#ffc531" s={INK} w={2} d="M0 -49L7 -42L0 -35L-7 -42z" />
      <P f="#523390" s={INK} w={2.2} d="M-28 -4L-37 0V14L-28 19zM28 -4L37 0V14L28 19z" />
      <P f="#7f57c9" s={INK} w={2.4} d="M-20 -21H20L30 -10V22L18 35H-18L-30 22V-10z" />
      <P f="#fff6de" s={INK} w={2.2} d="M-18 -11H18L22 -7V18L16 25H-16L-22 18V-7z" />
      <L c={INK} w={4} d="M-15 -3l9 9M-6 -3l-9 9M6 -3l9 9M15 -3l-9 9" />
      <L c={INK} w={3} d="M-10 17q3 -5 7 0t7 0t6 -1" />
    </>
  ),
  'nobodys-island': (
    <>
      <path d="M-39.8 2H39.8V23L0 46L-39.8 23z" fill="#2b8fdb" />
      <P f="#ecd08c" s="#8a6410" w={2.2} d="M-34 27Q-22 10 0 10T34 27Q18 40 0 40T-34 27z" />
      <At x={-8} y={24} s={1.75}>
        <Palm x={0} y={0} />
      </At>
      <At x={15} y={23} s={1.5}>
        <Sheep />
      </At>
    </>
  ),
};
