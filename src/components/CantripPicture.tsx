import type { ReactNode } from 'react'

/* Drawn on a 24 by 24 grid, in three parts of the palette: `ln` a pale line, `hi` the cantrip
   color, `lo` violet. Never gold, which is for progress. The other classes say how a part
   arrives (styles.css). Without them a picture is complete, so it can always stand still. */
const PICTURES: Record<string, ReactNode> = {
  water: (
    <>
      <path className="hi arrive-fill" d="M6.7 9.5h10.6l-1.1 10a1 1 0 0 1-1 .9H8.8a1 1 0 0 1-1-.9z" />
      <path className="ln" d="M5 3h14l-1.8 16.4a2 2 0 0 1-2 1.8H8.8a2 2 0 0 1-2-1.8z" />
    </>
  ),
  fruit: (
    <>
      <path className="hi" d="M12 8.2C10 6.6 4.5 6.8 4.5 12.7c0 4.5 3 8.8 5.3 8.8 1 0 1.3-.6 2.2-.6s1.2.6 2.2.6c2.3 0 5.3-4.3 5.3-8.8 0-5.9-5.5-6.1-7.5-4.5z" />
      <path className="ln" d="M12 8c0-1.5-.3-2.7-1.2-3.8" />
      <path className="lo arrive-grow" d="M12.8 5.8c.3-2.6 2.2-3.8 5-3.8 0 2.6-1.8 4.2-5 3.8z" />
    </>
  ),
  stretch: (
    <>
      <circle className="hi" cx="12" cy="6" r="2.8" />
      <path className="ln" d="M12 11v5.2L8 21.5M12 16.2l4 5.3" />
      <path className="ln arrive-reach" d="M12 12.2 5 5.5M12 12.2l7-6.7" />
    </>
  ),
  'short-walk': (
    <>
      <path className="hi" d="M2.5 7.5c1.8 1.6 4.4 1.7 6.3 0L11 6l5.5 5c3.2.5 5 1.6 5 4v1.5h-19z" />
      <path className="ln" d="M2.5 19.5h19" />
      <path className="cut" d="m11.2 10.4 2-1.6M13.7 12.4l2-1.6" />
    </>
  ),
  'fresh-air': (
    <>
      <path className="ln arrive-draw" pathLength="1" d="M2.5 8.8h10.2a3 3 0 1 0-3-3" />
      <path className="ln tint-hi arrive-draw" pathLength="1" d="M2.5 13h16a3 3 0 1 1-3 3" />
      <path className="ln arrive-draw" pathLength="1" d="M2.5 17.2h7.3a2 2 0 1 1-2 2" />
    </>
  ),
  floss: (
    <>
      <path className="ln" d="M7.6 3.2C4.6 3.2 3.6 5.8 4 8.8c.4 2.5 1.5 3.6 1.9 6.1.4 2.7.7 5.9 2.3 5.9 2.1 0 1.3-5.9 3.8-5.9s1.7 5.9 3.8 5.9c1.6 0 1.9-3.2 2.3-5.9.4-2.5 1.5-3.6 1.9-6.1.4-3-.6-5.6-3.6-5.6-1.9 0-2.5 1-4.4 1s-2.5-1-4.4-1z" />
      <path className="ln tint-hi arrive-draw" pathLength="1" d="M1.5 12.5c6 0 14-1 21-6.5" />
    </>
  ),
  'wash-face': (
    <>
      <circle className="ln" cx="10.5" cy="13.5" r="8" />
      <path className="ln" d="M7.8 11.6v.6M13.2 11.6v.6M7.3 15.8c1.8 2 4.6 2 6.4 0" />
      <path className="hi arrive-drop" d="M19 1.5c2 2.7 3 4.2 3 5.8a3 3 0 0 1-6 0c0-1.6 1-3.1 3-5.8z" />
    </>
  ),
  sunscreen: (
    <>
      <circle className="hi" cx="12" cy="12" r="4.8" />
      <path className="ln arrive-turn" d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7" />
    </>
  ),
  'clothes-ready': (
    <>
      <path className="hi" d="M8 3 2.5 6.4l2 5L7 10.3V21h10V10.3l2.5 1.1 2-5L16 3c-.7 1.7-2.1 2.6-4 2.6S8.7 4.7 8 3z" />
      <path className="lo arrive-grow" d="M12.8 10.5h2.4v2.9h-2.4z" />
    </>
  ),
  bed: (
    <>
      <rect className="lo" x="4.2" y="9.5" width="5.5" height="4.5" rx="1.5" />
      <path className="hi arrive-side" d="M10.5 9.5H18a3.3 3.3 0 0 1 3.3 3.3V17H10.5z" />
      <path className="ln" d="M2.5 4.5v15.5M2.5 17h19v3" />
    </>
  ),
  dishes: (
    <>
      <circle className="ln" cx="11" cy="13" r="8.8" />
      <circle className="hi" cx="11" cy="13" r="4.6" />
      <path className="lo arrive-grow" d="m19.5 1 1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />
    </>
  ),
  counters: (
    <>
      <path className="hi" d="M11.5 10h6l2 3.6V20a1.8 1.8 0 0 1-1.8 1.8h-6.4A1.8 1.8 0 0 1 9.5 20v-6.4z" />
      <path className="ln" d="M14.5 9.5V6M17.5 3H9.5v3h8zM9.5 6c0 1.5-.4 2.5-1.3 3.3" />
      <path className="lo arrive-spray" d="M4.5 3.2a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zM1.7 7.3a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zM1.7-.5a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4z" />
    </>
  ),
  tidy: (
    <g className="arrive-sweep">
      <path className="ln" d="M19.5 2.5 13 11" />
      <path className="hi" d="m9.3 9.3 6.8 5.2-3 7.2c-4.4-.4-8.3-2.8-10.6-6.5 2.8-1 5.2-3 6.8-5.9z" />
      <path className="cut" d="m8 18.3 2.2-3.6M4.9 15.8l3.3-2.6" />
    </g>
  ),
  plants: (
    <>
      <path className="hi arrive-up" d="M12.8 9.8c0-4.5-3-6.8-8.3-6.8 0 4.8 2.8 7.2 8.3 6.8zM12 12c0-3.6 2.6-5.7 7.5-5.7 0 4-2.6 6-7.5 5.7z" />
      <path className="ln" d="M12.3 15V9.5" />
      <path className="lo" d="M6 14.5h12L16.5 22h-9z" />
    </>
  ),
  'read-page': (
    <>
      <path className="lo" d="M12 6.5C10 5 7 4.5 3 4.5v13.5c4 0 7 .5 9 2z" />
      <path className="hi arrive-page" d="M12 6.5c2-1.5 5-2 9-2v13.5c-4 0-7 .5-9 2z" />
      <path className="cut" d="M15 9.8c1-.4 2-.6 3-.7M15 13.3c1-.4 2-.6 3-.7" />
    </>
  ),
  'good-thing': (
    <>
      <path className="ln" d="M18.5 13v6a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2H12" />
      <path className="ln tint-hi arrive-draw" pathLength="1" d="M8 16.5h6.5" />
      <path className="hi arrive-write" d="m19 2.2 2.8 2.8-8.3 8.3-3.6.8.8-3.6z" />
    </>
  ),
  breathe: (
    <>
      <circle className="ln arrive-breath" cx="12" cy="12" r="10" />
      <circle className="lo arrive-breath" cx="12" cy="12" r="6.8" />
      <circle className="hi" cx="12" cy="12" r="3.4" />
    </>
  ),
  'no-phone': (
    <>
      <rect className="ln" x="5.5" y="2" width="13" height="20" rx="2.8" />
      <path className="hi arrive-turn" d="M11.5 7.5a4.7 4.7 0 1 0 4.3 6.5 4.2 4.2 0 0 1-4.3-6.5z" />
    </>
  ),
  'text-friend': (
    <>
      <path className="lo" d="M5 3.5h14a2.5 2.5 0 0 1 2.5 2.5v8.5A2.5 2.5 0 0 1 19 17h-7l-5 4.5V17H5a2.5 2.5 0 0 1-2.5-2.5V6A2.5 2.5 0 0 1 5 3.5z" />
      <g className="arrive-up">
        <circle className="hi" cx="7.5" cy="10.3" r="1.6" />
        <circle className="hi" cx="12" cy="10.3" r="1.6" />
        <circle className="hi" cx="16.5" cy="10.3" r="1.6" />
      </g>
    </>
  ),
  thank: (
    <path className="hi arrive-breath" d="M12 21C5.5 16.5 2.5 12.9 2.5 8.9 2.5 5.8 4.9 3.5 7.6 3.5c1.8 0 3.4.9 4.4 2.5 1-1.6 2.6-2.5 4.4-2.5 2.7 0 5.1 2.3 5.1 5.4 0 4-3 7.6-9.5 12.1z" />
  ),
  flashcards: (
    <>
      <rect className="lo arrive-turn" x="7" y="3" width="13.5" height="11" rx="2" transform="rotate(10 13 9)" />
      <rect className="hi" x="2.5" y="9" width="14.5" height="11.5" rx="2" />
      <path className="cut" d="M6 13h7.5M6 16.5h4.5" />
    </>
  ),
  dishwasher: (
    <>
      <rect className="ln" x="3" y="2.5" width="18" height="19" rx="2.5" />
      <path className="ln" d="M3 7.8h18" />
      <circle className="hi arrive-up" cx="12" cy="14.5" r="3.8" />
    </>
  ),
}

/** Smaller cantrips drawn like the one they replaced. */
const LIKE: Record<string, string> = {
  'stretch-1': 'stretch',
  'walk-2': 'short-walk',
  dish: 'dishes',
  counter: 'counters',
  'put-away': 'tidy',
  plant: 'plants',
}

/** For cantrips the player wrote or learned from a spell. */
const SPARK = (
  <>
    <path className="hi" d="M10.5 3.5c.9 5.7 2.8 7.6 8.5 8.5-5.7.9-7.6 2.8-8.5 8.5C9.6 14.8 7.7 12.9 2 12c5.7-.9 7.6-2.8 8.5-8.5z" />
    <path className="lo arrive-grow" d="M18.8 1.5c.4 2.3 1.1 3 3.4 3.4-2.3.4-3 1.1-3.4 3.4-.4-2.3-1.1-3-3.4-3.4 2.3-.4 3-1.1 3.4-3.4z" />
  </>
)

/** The cantrips that have a picture of their own. */
export const PICTURED = [...Object.keys(PICTURES), ...Object.keys(LIKE)]

/** The small picture a cantrip leaves on Today each time it is cast. */
export const CantripPicture = ({ id }: { id: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {PICTURED.includes(id) ? PICTURES[LIKE[id] ?? id] : SPARK}
  </svg>
)
