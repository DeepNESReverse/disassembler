/**
 * The floors' background colours as the maps draw them (the record's palette, level.ts) against the
 * PPU's palette in play: on frames of the run, and on each floor started by the floor select.
 *   node --experimental-strip-types --no-warnings src/experiments/palette-check.ts
 */
import { Run } from '../run.ts';
import { gameGenie } from '../game-genie.ts';
import { floor, paletteOf, FLOORS } from '../level.ts';

const hex = (a: ArrayLike<number>) => Array.from(a, (v) => v.toString(16).padStart(2, '0')).join(' ');
for (let k = 0; k < FLOORS; k++) console.log(`floor ${k} record:  ${hex(paletteOf(floor(k)))}`);
const run = new Run();
for (const f of [300, 1100, 1300, 3500, 4100, 4300, 4500, 5000, 5900]) {
  run.to(f);
  console.log(`run frame ${f}, floor ${run.m.ram[0x497]}: ${hex(run.m.ppu.palette.subarray(0, 16))}`);
}
for (let k = 0; k < FLOORS; k++) {
  const r = new Run();
  gameGenie(r.m, [{ address: 0x977f, value: k, compare: 0x05 }]);
  for (let f = 210; f < r.pads.length; f++) r.pads[f] = 0;
  r.to(400);
  console.log(`select ${k}: ${hex(r.m.ppu.palette.subarray(0, 16))}`);
}
