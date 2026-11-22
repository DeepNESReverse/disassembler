/**
 * The maps the page shows (its levels) in the game's order (`$C8` 0-6, STATUS §2, §4): each the level's
 * whole grid of rooms (out/levels/<n>.png, src/render.ts). Page level n is `$C8` = n − 1.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { COLS, LEVELS, ROOM_H, ROWS } from './level.ts';

export const LABELS = [
  'Niagara',
  'The Bermuda Triangle',
  'Egypt',
  'Mu',
  'Scotland',
  'Scotland: the secret underground',
  'The ship (the last level)',
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = Array.from({ length: LEVELS }, (_, l) => {
    const w = COLS * 256;
    const h = ROWS * ROOM_H;
    return { n: l + 1, level: l, label: LABELS[l], src: `${l}.png`, w, h };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
