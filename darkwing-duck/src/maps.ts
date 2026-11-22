/**
 * The maps the page shows (its levels): one per stage, cut to the grid cells that hold its screens
 * (STATUS §4, §6), in the order the run plays them (the player picks the order on the map of St.
 * Canard; the Ship comes last).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json, out/levels/<n>.png
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { stage, type Stage } from './level.ts';
import { drawCell } from './render.ts';

/** The page's levels: the stage (`$31`) of each, in the run's order. */
export const ORDER = [2, 0, 1, 4, 5, 3, 6];

/** The page level (1-based) of a stage, or 0. */
export const pageOf = (st: number) => ORDER.indexOf(st) + 1;

/** The cut of a stage the page shows: the cells holding a screen, in px. */
export function cropOf(s: Stage) {
  const c0 = Math.min(...s.cells.map((c) => c.col));
  const r0 = Math.min(...s.cells.map((c) => c.row));
  const c1 = Math.max(...s.cells.map((c) => c.col));
  const r1 = Math.max(...s.cells.map((c) => c.row));
  return { ox: c0 * 256, oy: r0 * 240, w: (c1 - c0 + 1) * 256, h: (r1 - r0 + 1) * 240 };
}

export const crops = ORDER.map((st) => cropOf(stage(st)));

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const levels = ORDER.map((st, i) => {
    const s = stage(st);
    const { ox, oy, w, h } = crops[i];
    const rgba = new Int32Array(w * h).fill(-1);
    for (const c of s.cells) drawCell(st, c, rgba, w, c.col * 256 - ox, c.row * 240 - oy);
    writeFileSync(`out/levels/${i + 1}.png`, encodePng(rgba, w, h, 1));
    return { n: i + 1, stage: st, label: s.name, src: `${i + 1}.png`, w, h, ox, oy, screens: s.cells.length };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h} (from ${l.ox},${l.oy}), ${l.screens} screens`);
}
