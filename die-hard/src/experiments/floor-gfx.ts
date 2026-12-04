/**
 * What each floor is drawn with in play: the background's pattern table (PPUCTRL bit 4 on the
 * field's lines), the MMC1's CHR mode and banks, and the 16 background colours, on each floor started
 * by the floor-select code (`$977F`, experiments/floor-select.ts) once it is up.
 *   node --experimental-strip-types --no-warnings src/experiments/floor-gfx.ts [frame 330]
 */
import { Run } from '../run.ts';
import { gameGenie } from '../game-genie.ts';

const at = Number(process.argv[2] ?? 330);
const hex = (a: ArrayLike<number>) => Array.from(a, (v) => v.toString(16).padStart(2, '0')).join(' ');
for (let k = 0; k < 8; k++) {
  const run = new Run();
  gameGenie(run.m, [{ address: 0x977f, value: k, compare: 0x05 }]);
  for (let f = 210; f < run.pads.length; f++) run.pads[f] = 0;
  run.to(at);
  const mp = run.m.nes.mapper as unknown as { ctrl: number; chr0: number; chr1: number };
  const bg = new Set(Array.from(run.m.lineCtrl.subarray(16, 200), (c) => (c >> 4) & 1));
  console.log(`floor ${k}: bg table ${[...bg].join('/')}, mmc1 ctrl ${mp.ctrl.toString(16)} chr0 ${mp.chr0} chr1 ${mp.chr1}, palette ${hex(run.m.ppu.palette.subarray(0, 16))}`);
}
