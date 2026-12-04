/**
 * A contact sheet of the TAS on this NES: a picture every N movie frames, to see where the run
 * goes and that it reaches the ending.
 *   node --experimental-strip-types --no-warnings src/experiments/run-sheet.ts [every 240] [out runs/sheet]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [every = '240', out = 'runs/sheet'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const run = new Run();
const last = run.pads.length;
for (let f = Number(every); f <= last + Number(every); f += Number(every)) {
  run.to(Math.min(f, last));
  writeFileSync(`${out}/f${String(run.frame).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  if (f >= last) break;
}
console.log(`up to frame ${run.frame}`);
