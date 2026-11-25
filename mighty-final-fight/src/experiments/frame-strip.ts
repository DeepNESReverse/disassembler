/**
 * A strip of the run's frames as the game showed them, with the cells that decide the maps' page's
 * `inField` (camera.ts): `$67`, `$98`, rendering at line 100, the background palette all black.
 *   node --experimental-strip-types --no-warnings src/experiments/frame-strip.ts <from> <to> <step> <out.png>
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { inField } from '../camera.ts';

const [from, to, step, out] = process.argv.slice(2);
const a = +from, b = +to, s = +step;
const shots: Uint32Array[] = [];
const run = new Run();
const m = run.m;
for (let f = a; f <= b; f += s) {
  run.to(f);
  shots.push(m.ppu.pixels.slice(0, WIDTH * 240) as Uint32Array);
  const black = [...m.ppu.palette.slice(1, 16)].every((c) => c === 0x0f);
  console.log(f, `$67 ${m.ram[0x67].toString(16)} $98 ${m.ram[0x98].toString(16)} bg ${m.lineMask[100] & 0x08 ? 'on' : 'off'} y32 ${m.lineY[32]} black ${black} field ${inField(m)}`);
}
const cols = Math.min(8, shots.length), rows = Math.ceil(shots.length / cols);
const px = new Uint32Array(cols * 256 * rows * 240);
shots.forEach((p, i) => {
  const ox = (i % cols) * 256, oy = Math.floor(i / cols) * 240;
  for (let y = 0; y < 240; y++) px.set(p.subarray(y * 256, y * 256 + 256), (oy + y) * cols * 256 + ox);
});
writeFileSync(out, encodePng(px, cols * 256, rows * 240, 1));
