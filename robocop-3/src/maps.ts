/**
 * The maps the page shows (its levels) in the game's order (STATUS §4): each level's own map, and
 * after levels 1 and 2 the side area behind their door, which the run never enters: a walk of ours
 * plays it (src/detours.ts). Levels 3 and 4
 * are the same map (STATUS §4); the page has it twice, each with its own part of the run.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { ROWS } from './level.ts';
import { mapOf } from './render.ts';

export const LEVELS: { id: string; label: string; run: boolean }[] = [
  { id: 'l1a0', label: 'Level 1 — the streets at night', run: true },
  { id: 'l1a1', label: 'Level 1 — the park behind the door (our walk: the TAS skips it)', run: true },
  { id: 'l2a0', label: 'Level 2 — the factory', run: true },
  { id: 'l2a1', label: 'Level 2 — the refinery behind the door (our walk: the TAS skips it)', run: true },
  { id: 'l3a0', label: 'Level 3 — the city by day, to the right', run: true },
  { id: 'l4a0', label: 'Level 4 — the same city, back to the left', run: true },
  { id: 'l5a0', label: 'Level 5 — the computer room', run: true },
];

/** The page level (1-based) of a map id, or 0. */
export const levelOf = (id: string) => LEVELS.findIndex((l) => l.id === id) + 1;

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = LEVELS.map((l, i) => {
    const d = mapOf(l.id);
    const w = d.width * 256;
    const h = ROWS * 8;
    return { n: i + 1, maps: [l.id], label: l.label, src: `${l.id}.png`, w, h, run: l.run, pieces: [{ map: l.id, x: 0, y: 0, w, h }] };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
