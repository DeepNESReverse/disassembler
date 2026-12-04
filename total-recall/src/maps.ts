/**
 * The maps the page shows, in the game's order: the areas the run plays (STATUS §2, §4), each its
 * 128 columns (out/levels/a<n>.png, src/render.ts). The scenes between levels and the title are
 * left out. Page level n is the n-th of PAGE.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 *
 * The game shows no level names or numbers on screen in the run (its words are packed like its
 * maps, STATUS §6): until they are read, a level is labelled with the game's own area number `$A6`
 * and what it shows.
 */
import { writeFileSync } from 'node:fs';
import { BLOCKS, COLUMNS } from './level.ts';

/** The areas in the run's order, with what each shows. */
export const PAGE: { area: number; label: string }[] = [
  { area: 1, label: 'Area 1 — the street' },
  { area: 3, label: 'Area 3 — the office' },
  { area: 5, label: 'Area 5 — the security station' },
  { area: 7, label: 'Area 7 — the subway' },
  { area: 15, label: 'Area 15 — the building (eight rooms)' },
  { area: 10, label: 'Area 10 — the pipes' },
  { area: 18, label: 'Area 18 — the maze' },
  { area: 11, label: 'Area 11 — the city' },
  { area: 16, label: 'Area 16 — the caves' },
  { area: 19, label: 'Area 19 — the deep caves' },
  { area: 14, label: 'Area 14 — the reactor' },
];

/** Page level (1-based) of area `a`, 0 if the page does not show it. */
export const pageOf = (a: number) => PAGE.findIndex((p) => p.area === a) + 1;

if (import.meta.main) {
  const levels = PAGE.map(({ area, label }, i) => ({
    n: i + 1,
    area,
    label,
    src: `a${area}.png`,
    w: COLUMNS * 16,
    h: BLOCKS * 16,
  }));
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
