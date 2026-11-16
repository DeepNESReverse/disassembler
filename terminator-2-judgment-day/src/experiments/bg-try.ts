/**
 * Are the bike level's obstacles drawn apart from the road? (STATUS §22.) For each of $18, $1B, $26,
 * $33, $36 in a slot well inside the screen: the decoded road (header 6, each tile in the bank the
 * game drew it with, tile-banks.ts) laid at the camera, searched ±16 px, against the frame; the pixels
 * that differ near the object's place, off the sprites, and their box. Found: none, on every frame
 * tried (the road fits at -4, 2) — the obstacles are the road's own tiles.
 *   node --experimental-strip-types --no-warnings src/experiments/bg-try.ts
 */
import { WIDTH } from '../../libs/nes/src/ppu.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { area, tileAt, BIKE } from '../level.ts';
import { Run } from '../run.ts';
import { tileBanks } from '../tile-banks.ts';

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; palette: Uint8Array };
let pal: number[] = [];
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 100) pal = [...ppu.palette.subarray(0, 16)];
  scanline(line);
};
const a = area(BIKE), bk = tileBanks(BIKE), W = a.cols * 2, chr = m.cart.chr;
const roadAt = (wx: number, wy: number) => {
  const tx = wx >> 3, ty = wy >> 3;
  if (tx < 0 || ty < 0 || tx >= W || ty >= a.rows * 2 || bk[ty * W + tx] < 0) return -2;
  const { tile, palette: p } = tileAt(a, tx, ty);
  const at = bk[ty * W + tx] * 0x400 + (tile & 63) * 16 + (wy & 7);
  const bit = 7 - (wx & 7);
  const c = ((chr[at] >> bit) & 1) | (((chr[at + 8] >> bit) & 1) << 1);
  return NES_RGB[(c ? pal[p * 4 + c] : pal[0]) & 0x3f];
};
const want = new Set([0x18, 0x1b, 0x26, 0x33, 0x36]);
const got = new Map<number, number>();
const w = (o: number) => m.ram[o] | (m.ram[o + 1] << 8);
for (let f = 9400; f <= 11450; f++) {
  run.to(f);
  for (let s = 2; s < 0x20; s += 2) {
    const k = m.ram[0x547 + s];
    if (!want.has(k) || (got.get(k) ?? 0) > f - 40) continue;
    const cx = w(0xc4) + 16, cy = w(0xc6);
    const ox = w(0x427 + s) - cx, oy = w(0x447 + s) - cy;
    if (ox < 104 || ox > 200 || oy < 120 || oy > 168) continue;
    got.set(k, f);
    const frame = m.ppu.pixels;
    let best = { n: Infinity, x: cx, y: cy };
    for (let dy = -16; dy <= 16; dy++) {
      for (let dx = -16; dx <= 16; dx++) {
        let n = 0;
        for (let sy = 24; sy <= 199 && n < best.n; sy += 3) for (let sx = 0; sx < 256; sx += 3) if (roadAt(cx + dx + sx, cy + dy + sy) !== frame[sy * WIDTH + sx]) n++;
        if (n < best.n) best = { n, x: cx + dx, y: cy + dy };
      }
    }
    const oam = (m.nes as unknown as { oam: Uint8Array }).oam;
    const sprite = new Uint8Array(256 * 240);
    for (let i = 0; i < 64; i++) {
      if (oam[i * 4] >= 0xef) continue;
      const y = oam[i * 4] + 1, x = oam[i * 4 + 3];
      for (let r = 0; r < 16 && y + r < 240; r++) for (let j = 0; j < 8 && x + j < 256; j++) sprite[(y + r) * 256 + x + j] = 1;
    }
    let n = 0, x0 = 999, y0 = 999, x1 = -1, y1 = -1;
    for (let sy = Math.max(24, oy - 96); sy <= Math.min(199, oy + 32); sy++) {
      for (let sx = Math.max(0, ox - 104); sx <= Math.min(255, ox + 56); sx++) {
        const r = roadAt(best.x + sx, best.y + sy);
        if (r === -2 || sprite[sy * 256 + sx] || r === frame[sy * WIDTH + sx]) continue;
        n++, (x0 = Math.min(x0, sx)), (y0 = Math.min(y0, sy)), (x1 = Math.max(x1, sx)), (y1 = Math.max(y1, sy));
      }
    }
    console.log(`$${k.toString(16)} frame ${f} at ${ox},${oy}: road fits at ${best.x - cx},${best.y - cy}; ${n} pixels differ near it${n ? `, box ${x0},${y0}-${x1},${y1}` : ''}`);
  }
}
