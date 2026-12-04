// Movie frames of the run on one sheet, to look at a stretch closely: the frames given as
// `<from>-<to>/<step>` ranges (or single frames), 6 across at half size, into `<out>.png`.
//   node --experimental-strip-types --no-warnings src/experiments/frames-sheet.ts <out> 1888-1945/8 4264-4332/10
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [out, ...specs] = process.argv.slice(2);
const frames: number[] = [];
for (const s of specs) {
  const [range, step = '1'] = s.split('/');
  const [a, b = a] = range.split('-').map(Number);
  for (let f = a; f <= b; f += Number(step)) frames.push(f);
}
frames.sort((x, y) => x - y);
const run = new Run();
const shots = frames.map((f) => {
  run.to(f);
  return run.m.ppu.pixels.slice();
});
const half = process.env.FULL ? 1 : 2;
const cols = 6, w = WIDTH / half, h = HEIGHT / half, W = cols * (w + 2);
const H = Math.ceil(shots.length / cols) * (h + 2);
const sheet = new Uint32Array(W * H);
shots.forEach((px, i) => {
  const ox = (i % cols) * (w + 2), oy = Math.floor(i / cols) * (h + 2);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) sheet[(oy + y) * W + ox + x] = px[y * half * WIDTH + x * half];
});
writeFileSync(`${out}.png`, encodePng(sheet, W, H, 1));
console.log(`${shots.length} frames: ${frames.join(' ')} → ${out}.png`);
