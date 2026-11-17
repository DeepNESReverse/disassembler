/**
 * Pictures of what FCEUX had, where this NES cannot play the run itself: the capture's RAM laid over
 * this NES's every frame from the start (`Run.follow`), and a picture saved at each frame given, in
 * runs/follow/<frame>.png, plus one sheet of them all (runs/follow/sheet.png, half size).
 *   node --experimental-strip-types --no-warnings src/experiments/follow-shots.ts <frame> …
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { readCapture } from '../capture.ts';
import { Run } from '../run.ts';

const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
const last = frames[frames.length - 1];
mkdirSync('runs/follow', { recursive: true });
const run = new Run();
run.overlay = new Map();
for (const c of readCapture()) {
  if (c.frame > last) break;
  run.overlay.set(c.frame, c.ram.slice());
}
run.overlayFrom = 1;
const cols = Math.min(6, frames.length);
const rows = Math.ceil(frames.length / cols);
const w = WIDTH / 2;
const h = HEIGHT / 2;
const sheet = new Uint32Array(cols * w * rows * h);
frames.forEach((f, i) => {
  run.to(f);
  const px = run.m.ppu.pixels;
  writeFileSync(`runs/follow/${f}.png`, encodePng(px, WIDTH, HEIGHT, 1));
  const x0 = (i % cols) * w;
  const y0 = Math.floor(i / cols) * h;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      sheet[(y0 + y) * cols * w + x0 + x] = px[y * 2 * WIDTH + x * 2];
    }
});
writeFileSync('runs/follow/sheet.png', encodePng(sheet, cols * w, rows * h, 1));
console.log(`runs/follow/sheet.png: ${frames.join(' ')}`);
