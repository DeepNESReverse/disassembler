/**
 * The five stage pictures side by side, small (a look for seams, wrong colours, shifted columns):
 * out/levels/stage-<n>.png scaled down by `--scale` (default 4, every 4th pixel) into runs/maps-sheet.png,
 * bottoms aligned (each stage starts at the bottom), 8 px apart.
 *   node --experimental-strip-types --no-warnings src/experiments/maps-sheet.ts [--scale 4]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { decodeMap } from '../level.ts';
import { drawLines } from '../render.ts';
import { SPANS } from '../maps.ts';
import { opt } from '../../libs/kit/src/experiments/args.ts';

const scale = Number(opt('scale') ?? 4);
const map = decodeMap();
const pics = SPANS.map((s) => drawLines(map, s.top, s.bottom));
const gap = 8;
const cw = 256 / scale;
const H = Math.ceil(Math.max(...pics.map((p) => p.h)) / scale);
const W = pics.length * (cw + gap) - gap;
const px = new Uint32Array(W * H).fill(0x202020);
pics.forEach((p, i) => {
  const ph = Math.floor(p.h / scale);
  for (let y = 0; y < ph; y++)
    for (let x = 0; x < cw; x++) px[(H - ph + y) * W + i * (cw + gap) + x] = p.px[(y * scale) * p.w + x * scale];
});
mkdirSync('runs', { recursive: true });
writeFileSync('runs/maps-sheet.png', encodePng(px, W, H, 1));
console.log(`runs/maps-sheet.png ${W}×${H}`);
