/**
 * A floor's picture with the tiles the game never showed as decoded (out/levels/seen-<k>.json from
 * sweep.ts, plus the run's when given) tinted red: what is left to prove.
 *   node --experimental-strip-types --no-warnings src/seen-map.ts <k> [out runs/seen-<k>.png]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { floor } from './level.ts';
import { drawFloor, toRgb } from './render.ts';

const k = Number(process.argv[2]);
const out = process.argv[3] ?? `runs/seen-${k}.png`;
const f = floor(k);
const seen = new Set<number>();
for (const p of [`out/levels/seen-${k}.json`, `out/levels/seen-run-${k}.json`]) if (existsSync(p)) for (const t of JSON.parse(readFileSync(p, 'utf8'))) seen.add(t);
const { w, h, idx } = drawFloor(f);
const px = toRgb(idx);
let left = 0;
for (let ty = 0; ty < f.h * 2; ty++)
  for (let tx = 0; tx < f.w * 2; tx++) {
    if (seen.has(tx + ty * f.w * 2)) continue;
    left++;
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        const i = (ty * 8 + r) * w + tx * 8 + c;
        px[i] = (px[i] & 0xff00ff00) | 0xc0 | ((px[i] >> 2) & 0x3f3f00);
      }
  }
writeFileSync(out, encodePng(px, w, h, 1));
console.log(`floor ${k}: ${left} of ${f.w * 2 * f.h * 2} tiles not seen -> ${out}`);
