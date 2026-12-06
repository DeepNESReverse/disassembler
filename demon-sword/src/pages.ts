/**
 * The maps page's levels: which of the cartridge's maps (`$57`) each shows and where each map lies
 * on it. A stage whose two maps follow one another stands as one level, the second map to the
 * right of the first (the user, 2026-12-06: "1-1 and 1-2 are one level, put them side by side").
 *
 * The join is the game's own hand-over: in the 1163M capture the hero leaves map 0 at (8141, 302)
 * and starts map 1 at (128, 368) (src/experiments/map-joins.ts), so map 1 lies 66 px higher than
 * map 0 — map 0 is put 66 px down.
 *
 * The labels: the game names no level (STATUS §4); the stage is `$57 >> 1`.
 */
export interface Page {
  label: string;
  parts: { map: number; x: number; y: number }[];
}

export const PAGES: Page[] = [
  { label: 'Stage 1', parts: [{ map: 0, x: 0, y: 66 }, { map: 1, x: 8192, y: 0 }] },
  { label: 'Stage 2-1', parts: [{ map: 2, x: 0, y: 0 }] },
  { label: 'Stage 2-2', parts: [{ map: 3, x: 0, y: 0 }] },
  { label: 'Stage 3-1', parts: [{ map: 4, x: 0, y: 0 }] },
  { label: 'Stage 3-2', parts: [{ map: 5, x: 0, y: 0 }] },
  { label: 'Stage 4', parts: [{ map: 6, x: 0, y: 0 }] },
  { label: 'Statue room', parts: [{ map: 7, x: 0, y: 0 }] },
  { label: 'Blue room 1', parts: [{ map: 8, x: 0, y: 0 }] },
  { label: 'Blue room 2', parts: [{ map: 9, x: 0, y: 0 }] },
];

/** The page level (1…) a map is on and where its (0, 0) lies there. */
export function pageOf(map: number): { n: number; x: number; y: number } | null {
  for (let i = 0; i < PAGES.length; i++) {
    const p = PAGES[i].parts.find((q) => q.map === map);
    if (p) return { n: i + 1, x: p.x, y: p.y };
  }
  return null;
}
