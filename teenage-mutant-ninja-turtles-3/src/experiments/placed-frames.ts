/**
 * Where the packed run (out/levels/take.bin.gz) lays the field of one page level, frame by frame:
 * printed as runs of frames at the same place (or moving smoothly), to find frames laid somewhere
 * the camera never goes.
 *   node --experimental-strip-types --no-warnings src/experiments/placed-frames.ts <page level>
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MAP, SIZE } from '../take-pack-layout.ts';

const want = Number(process.argv[2]);
const data = gunzipSync(readFileSync('out/levels/take.bin.gz'));
const frames = (data[4] | (data[5] << 8) | (data[6] << 16)) + 1;
const s = new Uint8Array(SIZE);
const i16 = (lo: number, hi: number) => (((hi << 8) | lo) << 16) >> 16;
let o = 10;
let run: { from: number; to: number; x0: number; y0: number; x1: number; y1: number } | null = null;
const flush = () => run && console.log(`frames ${run.from}-${run.to}: x ${run.x0}→${run.x1}, y ${run.y0}→${run.y1}`);
for (let f = 0; f < frames; f++) {
  const count = data[o] | (data[o + 1] << 8);
  o += 2;
  for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
  o += 2 + 2 * (data[o] | (data[o + 1] << 8));
  if (s[0] !== want || !s[1]) continue;
  const x = i16(s[MAP], s[MAP + 1]);
  const y = i16(s[MAP + 2], s[MAP + 3]);
  if (run && f - run.to <= 2 && Math.abs(x - run.x1) <= 8 && Math.abs(y - run.y1) <= 8) {
    run.to = f;
    run.x1 = x;
    run.y1 = y;
  } else {
    flush();
    run = { from: f, to: f, x0: x, y0: y, x1: x, y1: y };
  }
}
flush();
