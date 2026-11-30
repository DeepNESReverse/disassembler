/**
 * Whether an area's background palette moves on its own (water, lava): the area entered as
 * check.ts enters it, then its 16 background palette entries every `step` frames for `n` frames,
 * each distinct set once with the frames it was seen on.
 *   node --experimental-strip-types --no-warnings src/experiments/palette-cycle.ts <area> [n] [step]
 */
import { Run } from '../run.ts';

const [area, n = 120, step = 1] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(2200);
const m = run.m;
m.ram[0x01] = area - 1;
m.ram[0x02] = 2 * (area - 1);
for (let i = 0; i < 2000 && m.ram[0x01] === area - 1; i++) {
  run.pads[run.frame + 1] = i % 40 < 2 ? 1 : 0;
  run.to(run.frame + 1);
}
const seen = new Map<string, number[]>();
for (let i = 0; i < n; i++) {
  run.pads[run.frame + 1] = 0;
  run.to(run.frame + 1);
  if (i % step) continue;
  const p = [...(m.ppu as unknown as { palette: Uint8Array }).palette.subarray(0, 16)].map((v) => v.toString(16).padStart(2, '0')).join(' ');
  seen.set(p, [...(seen.get(p) ?? []), run.frame]);
}
for (const [p, frames] of seen) console.log(`${p}  (${frames.length} frames, first ${frames[0]})`);
