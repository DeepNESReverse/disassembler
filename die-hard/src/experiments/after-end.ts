/**
 * The run past the movie's last row, pads let go: the ending plays on its own after the TAS's last
 * input. A picture every N frames.
 *   node --experimental-strip-types --no-warnings src/experiments/after-end.ts [frames 3600] [every 120] [out runs/after-end]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [count = '3600', every = '120', out = 'runs/after-end'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const run = new Run();
const last = run.pads.length;
for (let f = last; f <= last + Number(count); f += Number(every)) {
  run.to(f);
  writeFileSync(`${out}/f${String(run.frame).padStart(5, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
}
console.log(`up to frame ${run.frame}`);
