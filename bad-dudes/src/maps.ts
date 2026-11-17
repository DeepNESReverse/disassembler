/**
 * The maps the page shows (its levels) in the game's order (STATUS §5). The trucks (level 2) and
 * the train (level 5) are not on it yet: their field is three bands of their own scroll (§5).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { level } from './level.ts';

/** The page's levels: the game's level ($02C0) and its name (from the pictures). */
export const LEVELS: { level: number; label: string }[] = [
  { level: 0, label: 'Level 1 — the city streets' },
  { level: 2, label: 'Level 3 — the sewers' },
  { level: 3, label: 'Level 4 — the forest' },
  { level: 5, label: 'Level 6 — the cave' },
  { level: 6, label: 'Level 7 — the Dragon Ninja’s base' },
];

/** The page level (1-based) of the game's level ($02C0), or 0. */
export const pageOf = (n: number) => LEVELS.findIndex((l) => l.level === n) + 1;

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = LEVELS.map((l, i) => {
    const d = level(l.level);
    return { n: i + 1, level: l.level, label: l.label, src: `${l.level}.png`, w: d.width, h: d.height, pieces: [{ level: l.level, x: 0, y: 0, w: d.width, h: d.height }] };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
