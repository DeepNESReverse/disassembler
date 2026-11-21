// A screen drawn from its nametable and the pattern tables as the PPU had them, in greys (colour index 0-3 by
// value, the palette ignored) — for a screen the run passes while it is still black. Sprites too, over it.
//   node --experimental-strip-types --no-warnings src/experiments/screen-gray.ts frame out.png
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Run } from '../run.ts';
const f = Number(process.argv[2]);
const run = new Run(); run.to(f);
const s = (run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array; chr: Uint8Array; ctrl: number; oam: Uint8Array } }).snapshot();
const bgBase = (s.ctrl & 0x10) ? 0x1000 : 0, spBase = (s.ctrl & 0x08) ? 0x1000 : 0;
const grey = [0x000000, 0x555555, 0xaaaaaa, 0xffffff];
const out = new Uint32Array(256 * 240);
const px = (base: number, t: number, x: number, y: number) => { const o = base + t * 16; return ((s.chr[o + y] >> (7 - x)) & 1) | (((s.chr[o + y + 8] >> (7 - x)) & 1) << 1); };
for (let ty = 0; ty < 30; ty++) for (let tx = 0; tx < 32; tx++) {
  const t = s.nametables[ty * 32 + tx];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out[(ty * 8 + y) * 256 + tx * 8 + x] = grey[px(bgBase, t, x, y)];
}
for (let i = 0; i < 64; i++) {
  const y0 = s.oam[i * 4] + 1, t = s.oam[i * 4 + 1], a = s.oam[i * 4 + 2], x0 = s.oam[i * 4 + 3];
  if (y0 >= 240) continue;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = px(spBase, t, a & 0x40 ? 7 - x : x, a & 0x80 ? 7 - y : y);
    if (v && y0 + y < 240 && x0 + x < 256) out[(y0 + y) * 256 + x0 + x] = [0, 0xff6060, 0xffa0a0, 0xffe0e0][v];
  }
}
writeFileSync(process.argv[3], encodePng(out, 256, 240, 2));
console.log(process.argv[3], 'bg pattern', bgBase.toString(16), 'sprites', spBase.toString(16));
