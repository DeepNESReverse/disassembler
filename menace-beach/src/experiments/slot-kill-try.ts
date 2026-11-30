/**
 * What each object slot is: from movie frame `f`, one slot at a time is freed (the columns of the
 * object table `$04E0-$05FF` named by `KILL` set to $FF, as a free slot has them) and the game runs `n` frames on the movie's
 * pads; a still of each, and one untouched, show what went.
 *   node --experimental-strip-types --no-warnings src/experiments/slot-kill-try.ts <out dir> <f> [n] [slots]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const [dir, fText, nText = '30', slotsText = '0,1,2,3,4,5,6,7'] = process.argv.slice(2);
const f = Number(fText);
/** The columns set to $FF to free a slot (`KILL=540,…`, hex). */
const COLUMNS = (process.env.KILL ?? '540').split(',').map((h) => parseInt(h, 16));
const n = Number(nText);
mkdirSync(dir, { recursive: true });
const run = new Run();
run.to(f);
const base = saveState(run.m);
const shot = (name: string) => writeFileSync(join(dir, `${name}.png`), encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
run.to(f + n);
shot('none');
for (const s of slotsText.split(',').map(Number)) {
  loadState(run.m, base);
  run.frame = f;
  for (const column of COLUMNS) run.m.ram[column + s] = 0xff;
  run.to(f + n);
  shot(`slot${s}`);
}
