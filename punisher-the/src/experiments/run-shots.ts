/**
 * Pictures of the run on this NES at the frames given, in runs/shots/<frame>.png and one sheet of
 * them all at half size (runs/shots/sheet.png).
 *   HOLD=312:28 node --experimental-strip-types --no-warnings src/experiments/run-shots.ts <frame> …
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
mkdirSync('runs/shots', { recursive: true });
const run = new Run();
const cols = Math.min(6, frames.length);
const rows = Math.ceil(frames.length / cols);
const w = WIDTH / 2;
const h = HEIGHT / 2;
const sheet = new Uint32Array(cols * w * rows * h);
frames.forEach((f, i) => {
  run.to(f);
  const px = run.m.ppu.pixels;
  writeFileSync(`runs/shots/${f}.png`, encodePng(px, WIDTH, HEIGHT, 1));
  const x0 = (i % cols) * w;
  const y0 = Math.floor(i / cols) * h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sheet[(y0 + y) * cols * w + x0 + x] = px[y * 2 * WIDTH + x * 2];
});
writeFileSync('runs/shots/sheet.png', encodePng(sheet, cols * w, rows * h, 1));
console.log(`runs/shots/sheet.png: ${frames.join(' ')}`);
