/**
 * The maps the page shows (its levels): the building's floors from the bottom up, as the game names
 * them (STATUS §4: the text in bank 4, PRG $11531, "4th 30th 31st 32nd 33rd 34th 35th"; the roof,
 * "on the roof!", PRG $12DD8). Page level n is the floor index `$0497` n − 1.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json + the pictures
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { FLOORS, floor } from './level.ts';
import { drawFloor, toRgb } from './render.ts';

export interface PageLevel {
  n: number;
  /** The floor's name as the game writes it. */
  label: string;
  index: number;
  w: number;
  h: number;
  pieces: { id: string; label: string; src: string; x: number; y: number; w: number; h: number }[];
}

export const NAMES = ['4th floor', '30th floor', '31st floor', '32nd floor', '33rd floor', '34th floor', '35th floor', 'Roof'];

export const LEVELS: PageLevel[] = Array.from({ length: FLOORS }, (_, k) => {
  const f = floor(k);
  const w = f.w * 16;
  const h = f.h * 16;
  const src = `floor-${k}.png`;
  return { n: k + 1, label: NAMES[k], index: k, w, h, pieces: [{ id: `floor-${k}`, label: NAMES[k], src, x: 0, y: 0, w, h }] };
});

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  for (let k = 0; k < FLOORS; k++) {
    const { w, h, idx } = drawFloor(floor(k));
    writeFileSync(`out/levels/floor-${k}.png`, encodePng(toRgb(idx), w, h, 1));
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
  for (const l of LEVELS) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}`);
}
