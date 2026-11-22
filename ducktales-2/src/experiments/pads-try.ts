/**
 * From a frame of the run, hold scripted pads instead of the movie's and snap the screen: what a
 * screen does with a button (the world map's ways into the item shop, STATUS §9).
 *   node --experimental-strip-types --no-warnings src/experiments/pads-try.ts <frame> <pads> <snap frames…>
 * `pads`: `frames:pad,…` relative to the start (pad bits A 1, B 2, Select 4, Start 8, Up 16, Down 32,
 * Left 64, Right 128), each held until the next.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [f0, script, ...snaps] = process.argv.slice(2);
const start = Number(f0);
const steps = script.split(',').map((s) => s.split(':').map(Number));
const run = new Run();
const last = Math.max(...snaps.map(Number));
// The movie's line `f` is movie frame f + 1 (run.ts): replace the pads from the start on.
for (let i = 1; i <= last; i++) {
  let pad = 0;
  for (const [at, p] of steps) if (i >= at) pad = p;
  run.pads[start + i - 1] = pad;
}
run.to(start);
mkdirSync('runs/pads', { recursive: true });
for (const s of snaps.map(Number).sort((a, b) => a - b)) {
  run.to(start + s);
  const out = `runs/pads/${start}+${s}.png`;
  writeFileSync(out, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  console.log(out, `$8A=${run.m.ram[0x8a]} $C8=${run.m.ram[0xc8]}`);
}
