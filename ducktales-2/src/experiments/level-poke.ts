/**
 * Poke a RAM cell on a frame of the run and snap the screen some frames later: does the cell pick
 * the level?
 *   node --experimental-strip-types --no-warnings src/experiments/level-poke.ts <frame> <cell hex> <value> [after, 600] [pads]
 * `pads`: `hold` keeps the run's pads, a number holds that pad (0 = none) from the poke on.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [f, cell, value, after = '600'] = process.argv.slice(2);
const run = new Run();
run.to(Number(f));
const a = parseInt(cell, 16);
run.m.ram[a] = Number(value);
run.to(Number(f) + Number(after));
mkdirSync('runs/poke', { recursive: true });
const out = `runs/poke/${f}-${cell}-${value}.png`;
writeFileSync(out, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
console.log(out);
