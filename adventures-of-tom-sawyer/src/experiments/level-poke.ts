/**
 * Into a stage without playing: FCEUX's run (`Run`) to movie frame `AT` (on the title), the stage
 * cell `$00B2` set to n, then the movie's own pads on (they press Start), and a still of each frame
 * given.
 *   AT=30 node --experimental-strip-types --no-warnings src/experiments/level-poke.ts <out dir> <stage,…> <frame,…>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const [dir, stages, frames] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const AT = Number(process.env.AT ?? 30);
const run = new Run();
run.to(AT);
const state = saveState(run.m);
for (const n of stages.split(',').map(Number)) {
  loadState(run.m, state);
  run.frame = AT;
  run.m.ram[0xb2] = n;
  for (const f of frames.split(',').map(Number)) {
    run.to(f);
    writeFileSync(join(dir, `s${n}-f${f}.png`), encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
  console.log(`stage ${n}: at ${run.frame} $00B2=${run.m.ram[0xb2]} lives ${run.m.ram[0xb0]}`);
}
