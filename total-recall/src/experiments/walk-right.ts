// How far right can an area's camera go? From movie frame `from` of the run, the pad is held
// (default Right) for `frames` frames, and the camera `$11:$10`, the area `$A6` and the hero's
// health are printed every 30 frames, with every 60th frame on a sheet (`out/areas/walk-<from>.png`).
//   node --experimental-strip-types --no-warnings src/experiments/walk-right.ts <from> [frames=900] [pad=right]
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { BUTTON } from '../machine.ts';
import { Run } from '../run.ts';

const from = Number(process.argv[2]);
const frames = Number(process.argv[3] ?? 900);
const pad = (process.argv[4] ?? 'right')
  .split('+')
  .reduce((b, k) => b | (BUTTON[(k.length === 1 ? k.toUpperCase() : k) as keyof typeof BUTTON] ?? 0), 0);
const run = new Run();
run.to(from);
const m = run.m;
const stills: Uint32Array[] = [];
for (let i = 1; i <= frames; i++) {
  m.frame(pad);
  if (i % 60 === 0) stills.push(m.ppu.pixels.slice());
  if (i % 30 === 0)
    console.log(`+${i}: area ${m.ram[0xa6]} camera ${(m.ram[0x11] << 8) | m.ram[0x10]} mask ${m.ram[0x32].toString(16)}`);
}
// Every 60th frame of the walk, 5 across at half size.
const cols = 5, w = WIDTH / 2, h = HEIGHT / 2, W = cols * (w + 2), H = Math.ceil(stills.length / cols) * (h + 2);
const sheet = new Uint32Array(W * H);
stills.forEach((px, i) => {
  const ox = (i % cols) * (w + 2), oy = Math.floor(i / cols) * (h + 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sheet[(oy + y) * W + ox + x] = px[y * 2 * WIDTH + x * 2];
});
writeFileSync(`out/areas/walk-${from}.png`, encodePng(sheet, W, H, 1));
