import type { EmoteId } from '@/session';
import type { ReactNode } from 'react';

// The drawings of the seven emotes (D-117), on a field of 120 by 124. The classes are in theme/emotes.css: a1 to a4 are
// the colours of each emote, o an ink outline, i an ink line, k ink, w paper, t a round tube. What is `free` is left out of
// the cream edge round the sticker. The other classes only name what moves.

/** A cloud with bad luck: it swells, strikes itself with its own bolt and sulks in the rain. */
const CLOUD: ReactNode = (
  <>
    <g className="dr">
      <path
        className="o"
        fill="#4fb3ef"
        d="M30 90C26 96 24 99 24 102A6 6 0 0 0 36 102C36 99 34 96 30 90z"
      />
      <path
        className="free"
        d="M27.5 101a3 3 0 0 0 2 3.5"
        fill="none"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </g>
    <g className="dr b">
      <path
        className="o"
        fill="#4fb3ef"
        d="M92 88C88 94 86 97 86 100A6 6 0 0 0 98 100C98 97 96 94 92 88z"
      />
      <path
        className="free"
        d="M89.5 99a3 3 0 0 0 2 3.5"
        fill="none"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </g>
    <g className="bolt">
      <path className="a4 o" d="M68 74L50 97H62L55 119L80 90H68L76 74z" />
    </g>
    <g className="cb">
      <path
        className="a1 o"
        d="M29 86C7 86 2 58 21 51C16 30 38 18 52 29C61 9 94 14 93 38C114 38 121 64 105 78C101 84 95 86 88 86z"
      />
      <path
        className="a2 free"
        d="M9.5 70C18 80 40 74 60 77S102 77 111 62C111 76 101 84.5 88 84.5H29C18 84.5 11 78 9.5 70z"
      />
      <path
        className="a3 free"
        d="M27 48C26 36 36 29 46 33C38 36 34 42 34 50zM62 27C68 20 79 20 84 27C76 25 69 27 65 32z"
      />
      <ellipse className="free" cx="33" cy="70" rx="6.5" ry="4.5" fill="#4f6d96" opacity="0.55" />
      <ellipse className="free" cx="88" cy="70" rx="6.5" ry="4.5" fill="#4f6d96" opacity="0.55" />
      <ellipse className="w free" cx="47" cy="57" rx="8.5" ry="8.5" />
      <circle className="i free" strokeWidth="2.4" cx="47" cy="57" r="8.5" />
      <ellipse className="k free" cx="49" cy="59" rx="3.57" ry="3.57" />
      <ellipse className="w free" cx="74" cy="57" rx="8.5" ry="8.5" />
      <circle className="i free" strokeWidth="2.4" cx="74" cy="57" r="8.5" />
      <ellipse className="k free" cx="73" cy="59" rx="3.57" ry="3.57" />
      <path className="i free" strokeWidth="4.6" d="M35 44L55 51M86 44L66 51" />
      <path className="i free" strokeWidth="3.8" d="M50 75Q60 66 71 75" />
      <path className="i free" strokeWidth="2.4" d="M56 79.5Q60.5 77 65 79.5" />
    </g>
  </>
);

/** A treasure chest that peeks about, snaps a card up and swallows it. */
const CHEST: ReactNode = (
  <>
    <g className="box">
      <path className="o" fill="#3b1d10" d="M20 54H100V76H20z" />
      <g className="free">
        <circle className="o" cx="34" cy="68" r="8" fill="#fbc02a" strokeWidth="2.4" />
        <circle cx="34" cy="68" r="4.4" fill="none" stroke="#a86b00" strokeWidth="1.6" />
        <circle className="o" cx="50" cy="66" r="9" fill="#fbc02a" strokeWidth="2.4" />
        <circle cx="50" cy="66" r="4.95" fill="none" stroke="#a86b00" strokeWidth="1.6" />
        <circle className="o" cx="67" cy="67" r="9" fill="#fbc02a" strokeWidth="2.4" />
        <circle cx="67" cy="67" r="4.95" fill="none" stroke="#a86b00" strokeWidth="1.6" />
        <circle className="o" cx="84" cy="69" r="7" fill="#fbc02a" strokeWidth="2.4" />
        <circle
          cx="84"
          cy="69"
          r="3.8500000000000005"
          fill="none"
          stroke="#a86b00"
          strokeWidth="1.6"
        />
      </g>
      <g className="loot">
        <g transform="translate(-7 0) rotate(13 88 62)">
          <path className="o" fill="#fffdf6" d="M76 44H102V80H76z" />
          <path className="free" fill="#e2502b" d="M81 49H97V75H81z" />
          <circle className="free" cx="89" cy="62" r="5" fill="#fffdf6" />
        </g>
      </g>
      <path className="a1 o" d="M16 72H104V101C104 106 101 109 96 109H24C19 109 16 106 16 101z" />
      <path
        className="a2 free"
        d="M17.5 94H102.5V101C102.5 105 100 107.5 96 107.5H24C20 107.5 17.5 105 17.5 101z"
      />
      <path className="i free" strokeWidth="2" d="M41 84H79M41 95H79" />
      <path className="a4 o" d="M25 72H38V109H25zM82 72H95V109H82z" />
      <g className="free" fill="#a86b00">
        <circle cx="31.5" cy="80" r="2" />
        <circle cx="31.5" cy="101" r="2" />
        <circle cx="88.5" cy="80" r="2" />
        <circle cx="88.5" cy="101" r="2" />
      </g>
      <path className="a4 o" d="M50 72H70V84C70 91 50 91 50 84z" />
      <path className="k free" d="M60 76a3.5 3.5 0 0 1 2 6.3V87H58V82.3A3.5 3.5 0 0 1 60 76z" />
      <g className="lid">
        <path className="a1 o" d="M14 60C13 34 26 20 42 20H78C94 20 107 34 106 60z" />
        <path className="a2 free" d="M15.5 52H104.5L104.5 58.5H15.5z" />
        <path className="a3 free" d="M43 25H64C54 27 47 29 43 34z" />
        <path
          className="a4 o"
          d="M25 60C24 42 27 28 34 21.5L46 20C39 28 37 42 38 60zM95 60C96 42 93 28 86 21.5L74 20C81 28 83 42 82 60z"
        />
        <ellipse className="w free" cx="49" cy="43" rx="9" ry="9" />
        <circle className="i free" strokeWidth="2.4" cx="49" cy="43" r="9" />
        <g className="look">
          <ellipse className="k free" cx="52.8" cy="43.5" rx="3.78" ry="3.78" />
        </g>
        <ellipse className="w free" cx="72" cy="43" rx="9" ry="9" />
        <circle className="i free" strokeWidth="2.4" cx="72" cy="43" r="9" />
        <g className="look">
          <ellipse className="k free" cx="75.8" cy="43.5" rx="3.78" ry="3.78" />
        </g>
        <path className="i free" strokeWidth="4.4" d="M38 30L56 33M64 28Q73 22 83 28" />
      </g>
    </g>
    <g className="cn free">
      <circle className="o" cx="46" cy="58" r="6" fill="#fbc02a" strokeWidth="2.2" />
    </g>
    <g className="cn b free">
      <circle className="o" cx="74" cy="58" r="6" fill="#fbc02a" strokeWidth="2.2" />
    </g>
  </>
);

/** A goat that eats the offered card and shakes its head. */
const GOAT: ReactNode = (
  <>
    <g className="ghead">
      <path className="a4 o" d="M47 40C42 26 32 12 13 13C10 14 11 18 14 19C26 23 30 34 34 48z" />
      <path
        className="a4 o"
        d="M73 40C78 26 88 12 107 13C110 14 109 18 106 19C94 23 90 34 86 48z"
      />
      <path
        className="i free"
        strokeWidth="2.2"
        d="M26 14L23 22M35 20L30 28M42 29L35 36M94 14L97 22M85 20L90 28M78 29L85 36"
      />
      <path className="a2 o" d="M37 50C24 42 12 46 5 57C16 66 30 66 40 60z" />
      <path className="a2 o" d="M83 50C96 42 108 46 115 57C104 66 90 66 80 60z" />
      <g className="gjaw">
        <path className="a3 o" d="M50 92C50 108 55 115 61 119C64 113 70 106 70 92z" />
        <path className="a2 o" d="M42 82C42 100 50 104 60 104S78 100 78 82z" />
      </g>
      <path
        className="a1 o"
        d="M60 32C80 32 86 45 83 60C81 72 80 78 80 84C80 95 71 98 60 98S40 95 40 84C40 78 39 72 37 60C34 45 40 32 60 32z"
      />
      <path className="a3 o" d="M41 84C41 74 50 72 60 72S79 74 79 84S71 97 60 97S41 94 41 84z" />
      <path className="i free" strokeWidth="4" d="M54 80L56 82M66 80L64 82" />
      <g className="gcard">
        <g transform="rotate(20 84 94)">
          <path className="o" fill="#fffdf6" d="M70 82L98 82V108H75L78 102L72 98L77 92L70 88z" />
          <path className="free" fill="#2c7f1e" d="M82 87H94V103H82z" />
          <path className="free" fill="#fffdf6" d="M88 90l4 5l-4 5l-4-5z" />
        </g>
      </g>
      <path className="i free" strokeWidth="3.4" d="M47 90Q60 95 74 88" />
      <ellipse className="w free" cx="49" cy="58" rx="9" ry="9" />
      <circle className="i free" strokeWidth="2.6" cx="49" cy="58" r="9" />
      <rect className="k free" x="44" y="57.5" width="10" height="4.5" rx="2.2" />
      <g className="glid free">
        <path className="a1" d="M38.5 56.5V46H59.5V56.5z" clipPath="circle(9.5px at 49px 58px)" />
        <path className="i free" strokeWidth="3" d="M40 56H58" />
      </g>
      <ellipse className="w free" cx="72" cy="58" rx="9" ry="9" />
      <circle className="i free" strokeWidth="2.6" cx="72" cy="58" r="9" />
      <rect className="k free" x="67" y="57.5" width="10" height="4.5" rx="2.2" />
      <g className="glid free">
        <path className="a1" d="M61.5 56.5V46H82.5V56.5z" clipPath="circle(9.5px at 72px 58px)" />
        <path className="i free" strokeWidth="3" d="M63 56H81" />
      </g>
      <path
        className="a3 o"
        d="M50 37C48 28 54 25 58 30C60 23 68 25 67 31C73 29 74 36 69 39C63 43 55 43 50 37z"
      />
    </g>
    <g className="crumb free">
      <path className="w o" strokeWidth="1.5" d="M88 96h5v5h-5z" />
    </g>
    <g className="crumb b free">
      <path className="w o" d="M82 100h4v4h-4z" />
    </g>
    <g className="crumb c free">
      <path className="w o" d="M90 92h4v5h-4z" />
    </g>
  </>
);

/** A kettle that waits, trembles and boils over. */
const KETTLE: ReactNode = (
  <>
    <g className="kbody">
      <path className="t" stroke="#1f2a33" strokeWidth="12" d="M31 58C22 8 98 8 89 58" />
      <path className="t free" stroke="#5b3a22" strokeWidth="6" d="M31 58C22 8 98 8 89 58" />
      <path className="a2 o" d="M88 88C108 82 101 62 113 52L104 43C94 50 94 60 84 66z" />
      <g className="klid">
        <path className="a2 o" d="M60 28a6 6 0 1 0 .1 0z" />
        <path className="a1 o" d="M35 52C36 38 84 38 85 52z" />
      </g>
      <path
        className="a1 o"
        d="M20 80C20 58 38 49 60 49S100 58 100 80C100 100 86 108 60 108S20 100 20 80z"
      />
      <path
        className="a2 free"
        d="M23 88C34 101 86 101 97 88C94 101 83 106.5 60 106.5S26 101 23 88z"
      />
      <path className="a3 free" d="M28 74C30 62 40 57 48 56C40 60 35 66 34 75z" />
      <g className="kred">
        <ellipse fill="#e0341f" className="free" cx="34" cy="86" rx="7" ry="5" />
        <ellipse fill="#e0341f" className="free" cx="86" cy="86" rx="7" ry="5" />
      </g>
      <ellipse className="w free" cx="47" cy="75" rx="8.5" ry="8.5" />
      <circle className="i free" strokeWidth="2.4" cx="47" cy="75" r="8.5" />
      <ellipse className="k free" cx="49" cy="76" rx="3.57" ry="3.57" />
      <ellipse className="w free" cx="73" cy="75" rx="8.5" ry="8.5" />
      <circle className="i free" strokeWidth="2.4" cx="73" cy="75" r="8.5" />
      <ellipse className="k free" cx="75" cy="76" rx="3.57" ry="3.57" />
      <path className="i free" strokeWidth="4.6" d="M36 63L54 68M84 63L66 68" />
      <path className="i free" strokeWidth="3.6" d="M51 93Q55 88 60 92T69 91" />
    </g>
    <g className="st free">
      <path
        d="M103 34a5.6 5.6 0 0 1 2.4-9.6a7.2 7.2 0 0 1 12.8 0a5.6 5.6 0 0 1 1.6 9.6z"
        fill="#fffdf6"
        stroke="#1f2a33"
        strokeWidth="2.4"
      />
    </g>
    <g className="st b free">
      <path
        d="M95 25a4.199999999999999 4.199999999999999 0 0 1 1.7999999999999998-7.199999999999999a5.4 5.4 0 0 1 9.600000000000001 0a4.199999999999999 4.199999999999999 0 0 1 1.2000000000000002 7.199999999999999z"
        fill="#fffdf6"
        stroke="#1f2a33"
        strokeWidth="2.4"
      />
    </g>
    <g className="st c free">
      <path
        d="M113 20.5a3.5 3.5 0 0 1 1.5-6a4.5 4.5 0 0 1 8 0a3.5 3.5 0 0 1 1 6z"
        fill="#fffdf6"
        stroke="#1f2a33"
        strokeWidth="2.4"
      />
    </g>
  </>
);

/** A crab that claps its claws. */
const CRAB: ReactNode = (
  <>
    <g className="crb">
      <g className="tt">
        <path className="t" stroke="#1f2a33" strokeWidth="12" d="M30 92L15 98L11 112" />
        <path className="t free" stroke="#b93420" strokeWidth="6" d="M30 92L15 98L11 112" />
        <path className="t" stroke="#1f2a33" strokeWidth="12" d="M36 100L27 107L25 117" />
        <path className="t free" stroke="#b93420" strokeWidth="6" d="M36 100L27 107L25 117" />
        <g transform="translate(120 0) scale(-1 1)">
          <path className="t" stroke="#1f2a33" strokeWidth="12" d="M30 92L15 98L11 112" />
          <path className="t free" stroke="#b93420" strokeWidth="6" d="M30 92L15 98L11 112" />
          <path className="t" stroke="#1f2a33" strokeWidth="12" d="M36 100L27 107L25 117" />
          <path className="t free" stroke="#b93420" strokeWidth="6" d="M36 100L27 107L25 117" />
        </g>
      </g>
      <g className="arm">
        <path className="t" stroke="#1f2a33" strokeWidth="14" d="M30 80C16 78 14 66 19 56" />
        <path className="t free" stroke="#b93420" strokeWidth="8" d="M30 80C16 78 14 66 19 56" />
        <path className="a1 o" d="M20 59C3 57-1 36 8 21C13 13 22 10 29 12C23 22 21 32 23 42z" />
        <g className="thumb">
          <path className="a4 o" d="M19 59C16 45 26 30 40 24C46 40 39 58 19 59z" />
        </g>
        <path className="a3 free" d="M7 38C6 30 10 23 15 19C12 27 12 34 13 41z" />
      </g>
      <g transform="translate(120 0) scale(-1 1)">
        <g className="arm">
          <path className="t" stroke="#1f2a33" strokeWidth="14" d="M30 80C16 78 14 66 19 56" />
          <path className="t free" stroke="#b93420" strokeWidth="8" d="M30 80C16 78 14 66 19 56" />
          <path className="a1 o" d="M20 59C3 57-1 36 8 21C13 13 22 10 29 12C23 22 21 32 23 42z" />
          <g className="thumb">
            <path className="a4 o" d="M19 59C16 45 26 30 40 24C46 40 39 58 19 59z" />
          </g>
          <path className="a3 free" d="M7 38C6 30 10 23 15 19C12 27 12 34 13 41z" />
        </g>
      </g>
      <path className="t" stroke="#1f2a33" strokeWidth="12" d="M50 64V50" />
      <path className="t free" stroke="#ea5238" strokeWidth="6" d="M50 64V50" />
      <path className="t" stroke="#1f2a33" strokeWidth="12" d="M70 64V50" />
      <path className="t free" stroke="#ea5238" strokeWidth="6" d="M70 64V50" />
      <path
        className="a1 o"
        d="M19 83C19 64 37 56 60 56S101 64 101 83C101 100 83 109 60 109S19 100 19 83z"
      />
      <path
        className="a2 free"
        d="M20.5 87C30 102 90 102 99.5 87C98 100 81 107.5 60 107.5S22 100 20.5 87z"
      />
      <path className="a3 free" d="M29 76C32 67 42 63 50 62C42 66 37 70 35 78z" />
      <ellipse className="free" cx="32" cy="85" rx="6.5" ry="4.5" fill="#8f1d10" opacity="0.4" />
      <ellipse className="free" cx="88" cy="85" rx="6.5" ry="4.5" fill="#8f1d10" opacity="0.4" />
      <ellipse className="w free" cx="49" cy="44" rx="9.5" ry="9.5" />
      <circle className="i free" strokeWidth="2.4" cx="49" cy="44" r="9.5" />
      <ellipse
        className="k free"
        cx="50.5"
        cy="43"
        rx="3.9899999999999998"
        ry="3.9899999999999998"
      />
      <ellipse className="w free" cx="71" cy="44" rx="9.5" ry="9.5" />
      <circle className="i free" strokeWidth="2.4" cx="71" cy="44" r="9.5" />
      <ellipse
        className="k free"
        cx="69.5"
        cy="43"
        rx="3.9899999999999998"
        ry="3.9899999999999998"
      />
      <path className="o" fill="#5a1410" d="M41 76Q60 81 79 76C80 93 71 100 60 100S40 93 41 76z" />
      <path className="w free" d="M43 77.5Q60 82 77 77.5L76.5 83Q60 87 43.5 83z" />
      <path className="free" fill="#ff8f8a" d="M50 95Q60 86 70 95Q65 98.5 60 98.5T50 95z" />
    </g>
  </>
);

/** A coconut whose lid flies off. */
const COCONUT: ReactNode = (
  <>
    <g className="nut">
      <g className="cap">
        <path className="a4 o" d="M60 26C56 12 42 5 28 11C34 20 46 26 60 26z" />
        <path className="a4 o" d="M60 26C62 11 76 4 91 9C87 20 74 27 60 26z" />
        <path
          className="i free"
          strokeWidth="1.8"
          d="M56 23C50 17 43 14 36 13M64 23C70 16 77 13 84 12"
        />
        <path
          className="a1 o"
          d="M22 45C28 30 42 21 60 21S92 30 98 45L88 39L78 48L68 39L58 48L48 39L38 48L30 40z"
        />
        <path className="a3 free" d="M34 36C39 30 46 27 52 26C46 30 42 34 40 39z" />
        <path className="i free" strokeWidth="2" d="M62 27L60 33M74 30L71 35M84 35L81 38" />
      </g>
      <path className="w o" d="M22 59C26 46 94 46 98 59C94 72 26 72 22 59z" />
      <path
        className="a1 o"
        d="M20 60L29 54L38 63L48 54L58 63L68 54L78 63L88 54L100 60C102 64 102.5 68 102.5 72C102.5 95 84 111 60 111S17.5 95 17.5 72C17.5 68 18 64 20 60z"
      />
      <path
        className="a2 free"
        d="M20 80C30 106 90 106 100 80C96 99 80 109.5 60 109.5S24 99 20 80z"
      />
      <path
        className="i free"
        strokeWidth="2"
        d="M25 73L23 80M95 73L97 80M28 88L31 93M92 88L89 93M44 104L49 105.5M76 104L71 105.5"
      />
      <g className="pop1">
        <ellipse className="w free" cx="43" cy="76" rx="12.5" ry="12.5" />
        <circle className="i free" strokeWidth="2.4" cx="43" cy="76" r="12.5" />
        <ellipse className="k free" cx="43" cy="76" rx="3.6" ry="3.6" />
        <ellipse className="w free" cx="77" cy="76" rx="12.5" ry="12.5" />
        <circle className="i free" strokeWidth="2.4" cx="77" cy="76" r="12.5" />
        <ellipse className="k free" cx="77" cy="76" rx="3.6" ry="3.6" />
      </g>
      <g className="oh">
        <ellipse className="o free" cx="60" cy="97" rx="6.5" ry="7.5" fill="#4a160e" />
        <path
          className="free"
          fill="#ff8f8a"
          d="M55.5 100.5a4.5 4 0 0 1 9 0Q60 104.5 55.5 100.5z"
        />
      </g>
    </g>
  </>
);

/** A tortoise that hides, peeps out and holds up a flower. */
const TORTOISE: ReactNode = (
  <>
    <g className="shl">
      <path className="a4 o" d="M20 98H42V111C42 115 20 115 20 111z" />
      <path className="a4 o" d="M78 98H100V111C100 115 78 115 78 111z" />
      <path className="a1 o" d="M13 92C10 52 32 24 60 24S110 52 107 92z" />
      <path
        className="a2 free"
        d="M44 33L76 33L84 54L60 62L36 54zM29 46L32 62L20 80C18 68 22 54 29 46zM91 46L88 62L100 80C102 68 98 54 91 46z"
      />
      <path className="a3 free" d="M36 39C43 32 51 29 58 28.5C51 32 46 36 43 41z" />
      <path
        className="a3 o"
        d="M17 84H103C110 84 114 88 114 93S110 102 103 102H17C10 102 6 98 6 93S10 84 17 84z"
      />
    </g>
    <path
      className="k free"
      d="M33 88C33 68 44 60 60 60S87 68 87 88C87 100 76 103 60 103S33 100 33 88z"
    />
    <g className="hd">
      <path
        className="a4 o"
        d="M34 82C32 62 43 52 60 52S88 62 86 82C86 99 76 106 60 106S34 99 34 82z"
      />
      <path
        className="free"
        fill="#aeb55f"
        d="M36 88C44 100 76 100 84 88C82 99 73 104.5 60 104.5S38 99 36 88z"
      />
      <ellipse className="free" cx="42" cy="89" rx="6.5" ry="4.5" fill="#e8705a" opacity="0.6" />
      <ellipse className="free" cx="78" cy="89" rx="6.5" ry="4.5" fill="#e8705a" opacity="0.6" />
      <g className="blink">
        <ellipse className="w free" cx="49" cy="77" rx="9.5" ry="9.5" />
        <circle className="i free" strokeWidth="2.4" cx="49" cy="77" r="9.5" />
        <ellipse
          className="k free"
          cx="50.5"
          cy="74.5"
          rx="3.9899999999999998"
          ry="3.9899999999999998"
        />
        <ellipse className="w free" cx="71" cy="77" rx="9.5" ry="9.5" />
        <circle className="i free" strokeWidth="2.4" cx="71" cy="77" r="9.5" />
        <ellipse
          className="k free"
          cx="72.5"
          cy="74.5"
          rx="3.9899999999999998"
          ry="3.9899999999999998"
        />
      </g>
      <path className="i free" strokeWidth="4.2" d="M38 66L51 59M82 66L69 59" />
      <path className="i free" strokeWidth="3.4" d="M52 95Q56 91 60 94T68 94" />
    </g>
    <g className="flw">
      <path className="t" stroke="#1f2a33" strokeWidth="9.5" d="M100 104C102 90 98 78 101 62" />
      <path
        className="t free"
        stroke="#5cab45"
        strokeWidth="3.5"
        d="M100 104C102 90 98 78 101 62"
      />
      <path className="a3 o" d="M101 86C108 78 114 78 118 81C115 88 108 90 101 86z" />
      <path
        className="o"
        fill="#ff8fb4"
        transform="rotate(0 101 50)"
        d="M101 49C93 43 93 32 101 32S109 43 101 49z"
      />
      <path
        className="o"
        fill="#ff8fb4"
        transform="rotate(72 101 50)"
        d="M101 49C93 43 93 32 101 32S109 43 101 49z"
      />
      <path
        className="o"
        fill="#ff8fb4"
        transform="rotate(144 101 50)"
        d="M101 49C93 43 93 32 101 32S109 43 101 49z"
      />
      <path
        className="o"
        fill="#ff8fb4"
        transform="rotate(216 101 50)"
        d="M101 49C93 43 93 32 101 32S109 43 101 49z"
      />
      <path
        className="o"
        fill="#ff8fb4"
        transform="rotate(288 101 50)"
        d="M101 49C93 43 93 32 101 32S109 43 101 49z"
      />
      <circle className="o" cx="101" cy="50" r="5.5" fill="#fbc02a" strokeWidth="2.6" />
      <path className="a4 o" d="M91 98C91 91 111 91 111 98S91 105 91 98z" />
    </g>
  </>
);

export const DRAWINGS: Readonly<Record<EmoteId, ReactNode>> = {
  cloud: CLOUD,
  chest: CHEST,
  goat: GOAT,
  kettle: KETTLE,
  crab: CRAB,
  coconut: COCONUT,
  tortoise: TORTOISE,
};

/** The colours a1 to a4. */
export const COLOURS: Readonly<Record<EmoteId, readonly [string, string, string, string]>> = {
  cloud: ['#8ea9c6', '#6683a6', '#d3e2ef', '#fbc02a'],
  chest: ['#c17d3d', '#8d5424', '#eab678', '#fbc02a'],
  goat: ['#d9a866', '#b07a3c', '#f6e2bd', '#8c7a66'],
  kettle: ['#e07f3e', '#b4551f', '#ffc592', '#c9ccd0'],
  crab: ['#ea5238', '#b93420', '#ffab8f', '#f4775d'],
  coconut: ['#96643a', '#6b4223', '#c99a68', '#5cab45'],
  tortoise: ['#4fa04c', '#357a3a', '#8fce74', '#d3d886'],
};
