// §39: the T-800's own frames, given by number, drawn in slot 0 (forced into the drawer at $80C6) at run frame
// `at` -> runs/hero-frames.png.  node --experimental-strip-types --no-warnings src/experiments/hero-frames-sheet.ts e0,e1,e2 [at]
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH, TRANSPARENT } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
const list = (process.argv[2] ?? 'e0,e1,e2').split(',').map((s) => parseInt(s, 16));
const at = Number(process.argv[3] ?? 2000);
const run = new Run(); const m = run.m; const r = m.ram;
let force = -1;
m.hooks.exec = (pc) => {
  if (force < 0 || pc !== 0x80c6 || m.cpu.x !== 0 || m.peek(0x80c6) !== 0xa0) return;
  const p = 0x8807 + 4 * force; r[0x89] = p & 255; r[0x8a] = p >> 8;
};
run.to(at);
const w = (a: number) => r[a] | (r[a + 1] << 8);
const C = 64, cells: Uint32Array[] = [];
for (const f of [...list, list[list.length - 1]]) {
  force = f; run.to(run.frame + 1);
  const sx = w(0x427) - (w(0xc4) + 16), sy = w(0x447) - w(0xc6);
  const px = new Uint32Array(C * C);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const X = sx - 32 + x, Y = sy - 56 + y;
    const v = X >= 0 && X < 256 && Y >= 0 && Y < 240 ? m.ppu.sprites[Y * WIDTH + X] : TRANSPARENT;
    px[y * C + x] = v === TRANSPARENT ? 0x303030 : v;
  }
  cells.push(px);
}
cells.shift(); // the picture lags the drawer by a frame
const out = new Uint32Array(cells.length * C * C);
cells.forEach((t, i) => { for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) out[y * cells.length * C + i * C + x] = t[y * C + x]; });
writeFileSync('runs/hero-frames.png', encodePng(out, cells.length * C, C, 3));
console.log('runs/hero-frames.png', list.map((v) => v.toString(16)).join(' '));
