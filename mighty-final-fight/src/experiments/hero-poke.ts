/**
 * Which character each value of `$34` is (STATUS §7): the run to frame 309 (the select screen, before
 * the TAS presses Down), then `$34` set to 0, 1 and 2 and the TAS's pads played on to frame 1 000; a
 * still of each → runs/hero-<n>.png, with the hero's energy `$3A` and level `$6B`.
 *   node --experimental-strip-types --no-warnings src/experiments/hero-poke.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { saveState, loadState } from '../machine.ts';

mkdirSync('runs', { recursive: true });
const run = new Run();
run.to(312);
const at = saveState(run.m);
for (const n of [0, 1, 2]) {
  loadState(run.m, at);
  run.frame = 312;
  run.m.ram[0x34] = n;
  run.to(700);
  const pic = run.m.ppu.pixels;
  writeFileSync(`runs/hero-${n}.png`, encodePng(pic, WIDTH, HEIGHT, 1));
  console.log(`$34 = ${n}: energy $3A ${run.m.ram[0x3a].toString(16)}, level ${run.m.ram[0x6b]}, the slot's set ${run.m.ram[0x320].toString(16)}`);
}
