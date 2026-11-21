// §40 more tiles for the title: every 1 KB CHR bank — the first and last frame of the TAS it is on screen (any
// PPU slot, by the per-line record) and how many frames — to borrow a 4 KB run of banks for the title's lower
// half that nothing near the title shows. Every `step` frames.
//   node --experimental-strip-types --no-warnings src/experiments/bank-first-use.ts [step] > runs/bank-first-use.txt
import { Run } from '../run.ts';
const step = Number(process.argv[2] ?? 2);
const run = new Run();
const size = run.m.cart.chr.length >> 10;
const first = new Int32Array(size).fill(-1), last = new Int32Array(size).fill(-1), count = new Int32Array(size);
for (let f = step; f < run.pads.length; f += step) {
  run.to(f);
  const lines = (run.m.ppu as unknown as { chrLines?: number[][] }).chrLines;
  if (!lines) continue;
  const seen = new Set<number>();
  for (const l of lines) if (l) for (const o of l) seen.add((o >> 10) % size);
  for (const b of seen) { if (first[b] < 0) first[b] = f; last[b] = f; count[b]++; }
}
console.log(`run ${run.pads.length} frames, step ${step}, ${size} banks`);
for (let b = 0; b < size; b++) console.log(`bank ${b.toString(16).padStart(2, '0')}: ${first[b] < 0 ? 'never' : `${first[b]}-${last[b]} (${count[b]} looks)`}`);
