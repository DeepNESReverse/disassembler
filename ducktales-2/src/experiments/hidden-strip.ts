/**
 * The rooms' bottom 16 px, which the screen never shows (STATUS §4): per level, the rooms whose strip
 * (tile rows 30-31) differs from the block row above it, the breakable blocks (`$EC-$F7`) in it, and
 * the list entries placed in it (y in the room 240-255).
 *   node --experimental-strip-types --no-warnings src/experiments/hidden-strip.ts
 */
import { level, tileAt, COLS, ROWS, LEVELS } from '../level.ts';
import { spawns } from '../objects.ts';

for (let l = 0; l < LEVELS; l++) {
  const lv = level(l);
  const blocks: Record<string, number> = {};
  let rooms = 0;
  let differ = 0;
  for (let cy = 0; cy < ROWS; cy++)
    for (let cx = 0; cx < COLS; cx++) {
      if (!lv.grid[cy * COLS + cx]) continue;
      rooms++;
      let d = false;
      for (let tx = 0; tx < 32; tx += 2) {
        const strip = tileAt(lv, cx * 32 + tx, cy * 32 + 30)!.block;
        if (strip !== tileAt(lv, cx * 32 + tx, cy * 32 + 28)!.block) d = true;
        if (strip >= 0xec && strip <= 0xf7) blocks['$' + strip.toString(16)] = (blocks['$' + strip.toString(16)] ?? 0) + 1;
      }
      if (d) differ++;
    }
  const placed = spawns(l).filter((e) => e.y % 256 >= 240).length;
  console.log(`level ${l} ${lv.name}: ${differ} of ${rooms} rooms' strips differ from the row above; breakable blocks there ${JSON.stringify(blocks)}; list entries in the strip ${placed}`);
}
