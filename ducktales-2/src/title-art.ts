/**
 * The title screen as the game plays it, for xrom's card (`art.title`): from power-on with no pads,
 * Start pressed at frame 300 (the intro's story skipped to the title, as ~/xrom-art-prep's recipe
 * does), then the title from frame `FROM` for `N` frames → <dir>/title.webp (a looping lossless WebP,
 * each different frame once with how long it stays) and <dir>/title.png (its last frame, for reduced motion). The game's own
 * pictures, headless.
 *   node --experimental-strip-types --no-warnings src/title-art.ts <dir>   (~/xrom/public/art/ducktales-2)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/art');
mkdirSync(out, { recursive: true });
const FROM = Number(process.env.FROM ?? 400);
const N = Number(process.env.N ?? 360);
const run = new Run();
for (let i = 0; i < run.pads.length; i++) run.pads[i] = 0;
for (let i = 300; i < 304; i++) run.pads[i] = 8;
run.to(FROM - 1);
// Runs of identical frames are kept once with their length (img2webp's -d), so the file holds only
// what moves.
const tmp = resolve(out, '.title-frames');
mkdirSync(tmp, { recursive: true });
const shots: { file: string; ms: number }[] = [];
let last: Int32Array | null = null;
for (let f = FROM; f < FROM + N; f++) {
  run.to(f);
  const px = run.m.ppu.pixels.slice(0, 256 * 240);
  if (last && px.every((v, i) => v === last![i])) {
    shots[shots.length - 1].ms += 1000 / 60;
    continue;
  }
  last = px;
  const file = resolve(tmp, `${shots.length}.png`);
  writeFileSync(file, encodePng(px, 256, 240, 1));
  shots.push({ file, ms: 1000 / 60 });
}
writeFileSync(resolve(out, 'title.png'), encodePng(last!, 256, 240, 1));
const args = ['-loop', '0', '-lossless'];
for (const s of shots) args.push('-d', String(Math.round(s.ms)), s.file);
const im = spawnSync('img2webp', [...args, '-o', resolve(out, 'title.webp')]);
if (im.status) throw new Error(`img2webp: ${im.stderr}`);
rmSync(tmp, { recursive: true });
console.log(`${N} frames, ${shots.length} different → ${out}/title.webp, title.png`);
