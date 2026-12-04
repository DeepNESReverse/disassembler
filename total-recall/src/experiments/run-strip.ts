// The TAS on this NES as pictures: a frame every N movie frames (default 500) into <out>, and one
// contact sheet of them all (`sheet.png`, 6 across, half size, the frame number on each), to see
// where the run goes and that it reaches the ending.
//   node --experimental-strip-types --no-warnings src/experiments/run-strip.ts <out> [every]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

const [out = 'out/strip', everyArg = '500'] = process.argv.slice(2);
const every = Number(everyArg);
mkdirSync(out, { recursive: true });
const run = new Run();
const last = run.pads.length;
const shots: { f: number; px: Uint32Array }[] = [];
for (let f = every; f <= last + every; f += every) {
  const at = Math.min(f, last);
  run.to(at);
  const px = run.m.ppu.pixels.slice();
  shots.push({ f: at, px });
  writeFileSync(join(out, `f${String(at).padStart(5, '0')}.png`), encodePng(px, WIDTH, HEIGHT, 1));
  if (at === last) break;
}
// The sheet: half-size frames, 6 across, a 2-px gap.
const cols = 6, w = WIDTH / 2, h = HEIGHT / 2, gap = 2;
const rows = Math.ceil(shots.length / cols);
const W = cols * (w + gap), H = rows * (h + gap);
const sheet = new Uint32Array(W * H);
shots.forEach(({ px }, i) => {
  const ox = (i % cols) * (w + gap), oy = Math.floor(i / cols) * (h + gap);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      sheet[(oy + y) * W + ox + x] = px[y * 2 * WIDTH + x * 2];
    }
});
writeFileSync(join(out, 'sheet.png'), encodePng(sheet, W, H, 1));
console.log(`${shots.length} frames, every ${every}, up to ${last} → ${out}/sheet.png (${cols} across, in order)`);
