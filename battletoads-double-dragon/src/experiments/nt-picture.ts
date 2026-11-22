/**
 * The field redrawn from what check.ts reads (each line's nametable page and scroll, the background
 * pattern table, the palette) beside the PPU's own picture of the frame -> runs/nt-<frame>.png.
 *   node --experimental-strip-types --no-warnings src/experiments/nt-picture.ts <frame>
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { runAt } from '../state-cache.ts';
import { lookOf } from '../render.ts';

const f = Number(process.argv[2]);
const run = runAt(f);
const look = lookOf(run);
const p = run.m.ppu as unknown as { vram: Uint8Array; pixels: Uint32Array };
const out = new Uint32Array(512 * 240);
for (let line = 0; line < 240; line++) {
  const y = run.m.lineY[line] % 240;
  for (let sx = 0; sx < 256; sx++) {
    const x = (run.m.lineX[line] + sx) & 255;
    const nt = run.m.lineNt[line];
    const tile = p.vram[nt + (y >> 3) * 32 + (x >> 3)];
    const attr = p.vram[nt + 0x3c0 + (y >> 5) * 8 + (x >> 5)];
    const pal = (attr >> ((((y >> 3) & 2) << 1) | ((x >> 3) & 2))) & 3;
    const lo = look.chr[tile * 16 + (y & 7)];
    const hi = look.chr[tile * 16 + (y & 7) + 8];
    const c = ((lo >> (7 - (x & 7))) & 1) | (((hi >> (7 - (x & 7))) & 1) << 1);
    out[line * 512 + sx] = NES_RGB[(c ? look.palette[pal * 4 + c] : look.palette[0]) & 0x3f];
    out[line * 512 + 256 + sx] = p.pixels[line * 256 + sx];
  }
}
writeFileSync(`runs/nt-${f}.png`, encodePng(out, 512, 240, 1));
