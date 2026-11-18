/**
 * Pictures of the run at movie frames (from cached states), with a line of RAM cells each.
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/frames.ts <out dir> <frame> … [CELLS=120,c9,ca]
 * One run forward from a cached state before the first frame; the nametables go to <dir>/<frame>.nt.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [dir, ...frames] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const cells = (process.env.CELLS ?? '120,c9,ca,cc,114,113').split(',').map((h) => parseInt(h, 16));
const list = frames.map(Number).sort((p, q) => p - q);
const run = Run.at(list[0] - 1);
for (const f of list) {
  run.to(f);
  writeFileSync(`${dir}/${f}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  writeFileSync(`${dir}/${f}.nt`, run.m.ppu.snapshot().nametables);
  console.log(`${f}: ${cells.map((c) => `${c.toString(16)}=${run.m.ram[c].toString(16)}`).join(' ')}`);
}
