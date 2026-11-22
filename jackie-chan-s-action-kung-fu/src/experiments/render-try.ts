/**
 * Draw an area whole (level.ts) with the background CHR and palette the run has at movie frame `f`
 * (line 100's pattern banks), to `runs/try-<entry>.png`.
 *   node --experimental-strip-types --no-warnings src/experiments/render-try.ts <entry hex> <frame> [pages] [stack]
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { chr, decodeMap, header } from '../level.ts';
import { runNear } from '../state-cache.ts';

const entry = parseInt(process.argv[2], 16);
const f = Number(process.argv[3]);
const h = header(entry);
const pages = Number(process.argv[4] ?? h.lastPage + 1);
const stack = process.argv[5] === 'stack';
const run = runNear(f - 2);
const m = run.m;
const banks: number[] = [];
let palette: number[] = [];
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; palette: Uint8Array };
const scan = ppu.scanline.bind(ppu);
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
ppu.scanline = (l) => {
  if (l === 100) {
    const base = ppu.ctrl & 0x10 ? 0x1000 : 0;
    banks.length = 0;
    for (let k = 0; k < 4; k++) banks.push(mapper.chrAt(base + k * 0x400));
    palette = [...ppu.palette.subarray(0, 16)];
  }
  scan(l);
};
run.to(f);
const md = decodeMap(h, pages, stack);
const W = md.w * 8;
const H = md.h * 8;
const px = new Uint32Array(W * H);
for (let ty = 0; ty < md.h; ty++)
  for (let tx = 0; tx < md.w; tx++) {
    const t = md.tiles[ty * md.w + tx];
    const g = md.pal[(ty >> 1) * (md.w / 2) + (tx >> 1)];
    const base = banks[t >> 6] + (t & 0x3f) * 16;
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        const v = ((chr[base + r] >> (7 - c)) & 1) | (((chr[base + r + 8] >> (7 - c)) & 1) << 1);
        px[(ty * 8 + r) * W + tx * 8 + c] = NES_RGB[(v ? palette[g * 4 + v] : palette[0]) & 0x3f];
      }
  }
writeFileSync(`runs/try-${entry.toString(16)}.png`, encodePng(px, W, H, 1));
console.log(`entry ${entry.toString(16)}: bank ${h.bank} header $${h.at.toString(16)} layout $${h.layout.toString(16)} blocks $${h.blocks.toString(16)} attrs $${h.attrs.toString(16)} vertical ${h.vertical} last page ${h.lastPage} → ${W}×${H}, chr ${banks.map((b) => b.toString(16)).join(' ')}`);
