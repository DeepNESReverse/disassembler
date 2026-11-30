/**
 * Does the camera go where `$36` says (`src/camera.ts`)? From movie frame `f`, `$36` held at `speed`
 * for `n` frames: the camera x every 30 frames and a still every `every` frames.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-try.ts <out dir> <f> <speed hex> [n] [every] [--freeze]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Camera } from '../camera.ts';
import { Run } from '../run.ts';

const args = process.argv.slice(2);
const [dir, fText, speedText, nText = '600', everyText = '100'] = args;
mkdirSync(dir, { recursive: true });
const run = new Run();
run.to(Number(fText));
const cam = new Camera(run.m);
cam.speed = parseInt(speedText, 16);
cam.freeze = args.includes('--freeze');
const xs: string[] = [];
for (let i = 1; i <= Number(nText); i++) {
  run.pads[run.frame + 1] = 0;
  run.to(run.frame + 1);
  cam.afterFrame();
  if (i % 30 === 0) xs.push(`${run.frame}:${cam.x}`);
  if (i % Number(everyText) === 0) writeFileSync(join(dir, `f${String(run.frame).padStart(5, '0')}.png`), encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
}
console.log(xs.join(' '));
