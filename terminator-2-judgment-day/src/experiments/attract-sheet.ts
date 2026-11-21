// What the game shows left alone (no pads from `from`), a picture every `step` frames, as a contact sheet with
// each frame's number → runs/attract.png. node --experimental-strip-types --no-warnings src/experiments/attract-sheet.ts from to step
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
const [a, b, step] = process.argv.slice(2).map(Number);
const run = new Run();
// KEEP=1: the run's own pads (to see its cutscenes), else none.
// ZERO_FROM=n: no pads from n (before a), so a left-alone stretch can be looked at in parts.
if (!process.env.KEEP) for (let f = Number(process.env.ZERO_FROM ?? a); f <= b + 2; f++) run.pads[f] = 0;
const shots: [number, Uint32Array][] = [];
for (let f = a; f <= b; f += step) { run.to(f); shots.push([f, Uint32Array.from(run.m.ppu.pixels.subarray(0, WIDTH * 240))]); }
const cols = 6, cw = 128, ch = 120, rows = Math.ceil(shots.length / cols);
const out = new Uint32Array(cols * cw * rows * ch);
shots.forEach(([, px], i) => {
  const ox = (i % cols) * cw, oy = Math.floor(i / cols) * ch;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) out[(oy + y) * cols * cw + ox + x] = px[(y * 2) * 256 + x * 2];
});
writeFileSync('runs/attract.png', encodePng(out, cols * cw, rows * ch, 2));
console.log(shots.map(([f]) => f).join(' '));
