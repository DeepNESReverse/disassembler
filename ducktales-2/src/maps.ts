/**
 * The maps the page shows (its levels) in the game's order (`$F6` 0-4, STATUS §4): each the level's
 * whole grid of rooms (out/levels/<n>.png, src/render.ts). Page level n is `$F6` = n − 1.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { level, LEVELS } from './level.ts';

export const LABELS = ['The Amazon', 'Transylvania', 'The African Mines', 'The Himalayas', 'The Moon'];

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = Array.from({ length: LEVELS }, (_, l) => {
    const lv = level(l);
    const w = lv.cols * 256;
    const h = lv.rows * 240;
    return { n: l + 1, level: l, label: LABELS[l], src: `${l}.png`, w, h };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
