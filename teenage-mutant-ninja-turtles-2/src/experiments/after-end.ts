/**
 * The run played past the movie's last frame with no pads: does the game reach its ending by itself
 * (the last boss beaten on the movie's last frames)? Writes stills to runs/after-end/ and prints the
 * frames $0042 and the hero's/boss's cells change.
 *   node --experimental-strip-types --no-warnings src/experiments/after-end.ts [frames after, 4000]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const more = Number(process.argv[2] ?? 4000);
const dir = 'runs/after-end';
mkdirSync(dir, { recursive: true });
const run = new Run();
const end = run.pads.length - 1;
run.to(end - 600);
for (let f = end - 600; f <= end + more; f += 1) {
  run.to(f);
  if ((f - end) % 300 === 0) {
    writeFileSync(`${dir}/f-${String(f).padStart(6, '0')}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
}
console.log(`movie ends ${end}; stills every 300 frames from ${end - 600} to ${end + more}`);
