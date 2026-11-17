/**
 * The maps the page shows (its levels) in the game's order (STATUS §5). The trucks (level 2) and
 * the train (level 5) are the band that goes with the camera, under the sky and the road as the
 * level ends (the trucks) or as they never change (the train) (level.ts).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { level } from './level.ts';

/** The page's levels: the map (level.ts: the game's level $02C0, 7 level 7's corridor) and its name (from the pictures). */
export const LEVELS: { level: number; label: string }[] = [
  { level: 0, label: 'Level 1 — the city streets' },
  { level: 1, label: 'Level 2 — the trucks' },
  { level: 2, label: 'Level 3 — the sewers' },
  { level: 3, label: 'Level 4 — the forest' },
  { level: 4, label: 'Level 5 — the train' },
  { level: 5, label: 'Level 6 — the cave' },
  { level: 6, label: 'Level 7 — the Dragon Ninja’s base' },
  { level: 7, label: 'Level 7 — the corridor of bosses' },
];

/** The page level (1-based) of a map (level.ts mapOf), or 0. */
export const pageOf = (n: number) => LEVELS.findIndex((l) => l.level === n) + 1;

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = LEVELS.map((l, i) => {
    const d = level(l.level);
    return { n: i + 1, level: l.level, label: l.label, src: `${l.level}.png`, w: d.width, h: d.height, pieces: [{ level: l.level, x: 0, y: 0, w: d.width, h: d.height }] };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
