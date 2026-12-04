/**
 * How well a timing (`timing-try.ts`: `DMA`, `NMI`, `LEAD`, `PHASE`) plays the TAS's game, scored
 * against the TAS's own video (`encode-compare.ts`, offset 120) from frame 200 to `UNTIL` every
 * `STEP` frames: the mean correlation of the whole picture, how many frames fall under 0.95, and the
 * first frame the pickups' number in the HUD (`$00A4`'s two digits) stops matching.
 *   DMA=513 PHASE=0 UNTIL=6000 node … src/experiments/encode-score.ts
 */
import { corr, encodeFrame, makeRun, ourFrame } from './encode-compare.ts';

const UNTIL = Number(process.env.UNTIL ?? 6000);
const STEP = Number(process.env.STEP ?? 3);
const OFFSET = 120;
// The pickups' digits in the 128 × 112 frame, and the whole frame.
const HUD = [26, 8, 42, 13];
const crop = (a: Float32Array, [x0, y0, x1, y1]: number[]) => {
  const out = new Float32Array((x1 - x0) * (y1 - y0));
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) out[(y - y0) * (x1 - x0) + x - x0] = a[y * 128 + x];
  let m = 0;
  for (const v of out) m += v;
  m /= out.length;
  let n = 0;
  for (let i = 0; i < out.length; i++) n += (out[i] -= m) ** 2;
  n = Math.sqrt(n) || 1;
  return out.map((v) => v / n);
};

const run = makeRun();
let sum = 0;
let count = 0;
let under = 0;
let hudParts = -1;
for (let f = 200; f <= UNTIL; f += STEP) {
  run.to(f);
  const ours = ourFrame(run.m.ppu.pixels);
  const theirs = encodeFrame(f + OFFSET);
  const c = corr(ours, theirs);
  sum += c;
  count++;
  if (c < 0.95 && c !== 0) under++;
  // A black frame (a stage's change) has nothing to compare: its correlation is 0.
  const h = corr(crop(ours, HUD), crop(theirs, HUD));
  if (hudParts < 0 && h < 0.9 && h !== 0 && c !== 0) hudParts = f;
}
const env = ['DMA', 'NMI', 'LEAD', 'PHASE', 'STALL']
  .map((k) => `${k}=${process.env[k] ?? '-'}`)
  .join(' ');
console.log(
  `${env}: mean ${(sum / count).toFixed(4)}, under 0.95 ${under}/${count}, HUD parts ${hudParts < 0 ? 'never' : hudParts}, lives ${run.m.ram[0xb0]} stage ${run.m.ram[0xb2]}`,
);
