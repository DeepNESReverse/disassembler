/**
 * A big stage's arena as the PPU holds it: both nametables (512 × 240, the screen's mirroring) drawn
 * with the frame's background CHR half and palette, at movie frames of the run.
 *   node --experimental-strip-types --no-warnings src/experiments/big-nametables.ts <out dir> <frame> …
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { Run } from '../run.ts';

const [dir, ...frames] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const run = new Run();
const ppu = run.m.ppu as unknown as { vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number };
const mapper = run.m.nes.mapper as unknown as { chrAt(a: number): number };
for (const f of frames.map(Number).sort((a, b) => a - b)) {
  run.to(f);
  const w = 512, h = 240;
  const px = new Uint32Array(w * h);
  const table = (ppu.ctrl & 0x10) << 8;
  const chr = run.m.cart.chr;
  for (let n = 0; n < 2; n++) {
    const nt = ppu.bank(n);
    for (let row = 0; row < 30; row++)
      for (let col = 0; col < 32; col++) {
        const t = ppu.vram[nt + row * 32 + col];
        const attr = ppu.vram[nt + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
        const p = (attr >> (((row & 2) << 1) | (col & 2))) & 3;
        for (let r = 0; r < 8; r++) {
          const a = mapper.chrAt(table + t * 16 + r);
          const lo = chr[a], hi = chr[a + 8];
          for (let c = 0; c < 8; c++) {
            const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
            px[(row * 8 + r) * w + n * 256 + col * 8 + c] = NES_RGB[(v ? ppu.palette[p * 4 + v] : ppu.palette[0]) & 0x3f];
          }
        }
      }
  }
  writeFileSync(join(dir, `big-f${f}.png`), encodePng(px, w, h, 1));
  console.log(`frame ${f}: stage ${run.m.ram[0x0d].toString(16)} ctrl ${ppu.ctrl.toString(16)} lines 40/120/200 x ${run.m.lineX[40]} ${run.m.lineX[120]} ${run.m.lineX[200]} y ${run.m.lineY[40]} ${run.m.lineY[200]}`);
}
