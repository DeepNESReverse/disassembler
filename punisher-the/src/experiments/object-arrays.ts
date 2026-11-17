/**
 * Where the objects' screen positions live: over a span of frames, the RAM cells whose value tracks
 * a sprite's x (or y) in the OAM page the NMI sends — counted per cell, with the stride the matching
 * cells come in (an object array is a run of cells at a fixed stride).
 *   HOLD=312:28 POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/object-arrays.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from = 1100, to = 1400] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
let oamPage = 7;
run.m.hooks.write = (a, v) => {
  if (a === 0x4014) oamPage = v;
};
const hitsX = new Uint32Array(0x800);
const hitsY = new Uint32Array(0x800);
for (let f = from; f <= to; f++) {
  run.to(f);
  const r = run.m.ram;
  const xs = new Set<number>();
  const ys = new Set<number>();
  for (let i = 0; i < 64; i++) {
    const o = (oamPage << 8) + i * 4;
    if (r[o] >= 0xef) continue;
    for (let d = -24; d <= 24; d++) xs.add((r[o + 3] + d) & 0xff);
    for (let d = -40; d <= 8; d++) ys.add((r[o] + d) & 0xff);
  }
  for (let a = 0x300; a < 0x800; a++) {
    if (a >> 8 === oamPage) continue;
    if (xs.has(r[a]) && r[a] !== 0) hitsX[a]++;
    if (ys.has(r[a]) && r[a] !== 0) hitsY[a]++;
  }
}
const n = to - from + 1;
const show = (name: string, hits: Uint32Array) =>
  console.log(
    `${name}: ` +
      [...hits]
        .map((h, a) => [a, h] as const)
        .filter(([, h]) => h >= n * 0.9)
        .map(([a]) => `$${a.toString(16)}`)
        .join(' '),
  );
show('near a sprite x every frame', hitsX);
show('near a sprite y every frame', hitsY);
