/**
 * The maps the page shows (its levels) in the game's order: one a stage's grid of screens (STATUS §4,
 * §5), cut to the cells that hold a screen (out/levels/<n>.png, src/render.ts).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { area, AREA_HEADERS, extent } from './level.ts';

/**
 * The page's levels: a grid (bank 3) and its name, read off the maps (the game names none on screen). The order is the run's: `$0072` counts the stages
 * cleared and the stage lists (`$DA46`, `$DAAC`) give each stage's areas. A grid can hold an area of
 * another stage (grid `$9E6A` holds the boss room `$BC58` of the eighth stage).
 */
export const LEVELS: { grid: number; label: string }[] = [
  { grid: 0x9e6a, label: 'Stage 1 — the diner and its kitchen' },
  { grid: 0x9eaa, label: 'Stage 2 — the pipes' },
  { grid: 0x9eea, label: 'Stage 3 — the ship' },
  { grid: 0x9faa, label: 'Stage 4 — the warehouse' },
  { grid: 0x9f6a, label: 'Stage 5 — the mansion' },
  { grid: 0x9f2a, label: 'Stage 6 — the clock tower' },
  { grid: 0x9fea, label: 'Stage 7 — the mine' },
  { grid: 0xa02a, label: 'Stage 8 — the future city' },
  { grid: 0xa06a, label: 'Stage 9 — Fat Cat’s fortress' },
];

/** A grid's first area header (its look where nothing else says). */
export const firstHeader = (grid: number) => AREA_HEADERS.find((h) => area(h).grid === grid)!;

/** The page level (1-based) of a grid, or 0. */
export const pageOf = (grid: number) => LEVELS.findIndex((l) => l.grid === grid) + 1;

/** The cut of a grid the page shows: the cells holding a screen, in px. */
export function cropOf(grid: number) {
  const e = extent(area(firstHeader(grid)));
  return { ox: e.c0 * 256, oy: e.r0 * 240, w: (e.c1 - e.c0 + 1) * 256, h: (e.r1 - e.r0 + 1) * 240 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // Loaded here only: compose.ts draws through render.ts, which reads this file.
  const { joined, BRANCH_NOTES } = await import('./compose.ts');
  const levels = LEVELS.map((l, i) => {
    const { ox, oy, w, h } = cropOf(l.grid);
    // The stage joined (src/compose.ts): its parts laid one after another, the page's switch.
    const j = joined(i + 1);
    // Its ways (compose.ts links): where Chip goes in, where he comes out; and the names of the parts
    // the run never plays, over their first screen.
    const links = j.links.map((k) => ({ from: k.from, to: k.to, label: k.label, by: k.by, run: k.run, fromHeader: k.fromHeader, toHeader: k.toHeader }));
    const captions = j.rooms
      .filter((r) => !r.run)
      .map((r) => {
        const c = r.cells[0];
        return { x: (c & 7) * 256 + r.dx + j.ox, y: (c >> 3) * 240 + r.dy + j.oy, text: (BRANCH_NOTES[r.header] ?? r.name) + (r.noWayIn ? ' — the way in is not known' : '') };
      });
    const join = { src: `${i + 1}-joined.png`, w: j.width, h: j.height, links, captions };
    return { n: i + 1, grid: l.grid, label: l.label, src: `${i + 1}.png`, w, h, ox, oy, joined: join, pieces: [{ grid: l.grid, x: 0, y: 0, w, h }] };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h} (from ${l.ox},${l.oy})`);
}
