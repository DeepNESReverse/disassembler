/**
 * One slot's sprites on a frame, drawn from the PPU's own sprite memory with the CHR banks of line 140
 * and with the mapper's banks after the frame, ×4 → runs/slot-<frame>-<slot>-{line,after}.png: which
 * banks the drawer's sprites go with (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/experiments/slot-picture.ts <frame> <slot>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { Run } from '../run.ts';

const [f, slot] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
let drawing = -1;
const owner = new Int8Array(64).fill(-1);
const sent = new Int8Array(64);
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  if (p === 0xeb18) drawing = m.nes.cpu.x;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = drawing;
  if (a === 0x4014) sent.set(owner);
};
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const CHR = (m.cart as unknown as { chr: Uint8Array }).chr;
let line140: number[] = [];
const ppu = m.ppu as unknown as { scanline(l: number): void; palette: Uint8Array };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (l) => {
  scanline(l);
  if (l === 140) line140 = [4, 5, 6, 7].map((i) => mapper.chrAt(i * 0x400));
};
run.to(f);
const oam = (m.nes as unknown as { oam: Uint8Array }).oam;
const after = [4, 5, 6, 7].map((i) => mapper.chrAt(i * 0x400));
mkdirSync('runs', { recursive: true });
for (const [name, banks] of [['line', line140], ['after', after]] as const) {
  const W = 256, H = 240, S = 4;
  const px = new Uint32Array(W * H).fill(0xff202020);
  for (let i = 63; i >= 0; i--) {
    if (sent[i] !== slot || oam[i * 4] >= 0xef) continue;
    const [y, tile, attr, x] = [oam[i * 4] + 1, oam[i * 4 + 1], oam[i * 4 + 2], oam[i * 4 + 3]];
    for (let r = 0; r < 8; r++) {
      const row = attr & 0x80 ? 7 - r : r;
      const a = tile * 16 + row;
      const lo = CHR[banks[a >> 10] + (a & 0x3ff)], hi = CHR[banks[(a + 8) >> 10] + ((a + 8) & 0x3ff)];
      for (let c = 0; c < 8; c++) {
        const bit = attr & 0x40 ? c : 7 - c;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (v && y + r < H && x + c < W) px[(y + r) * W + x + c] = 0xff000000 | NES_RGB[ppu.palette[0x10 + (attr & 3) * 4 + v] & 0x3f];
      }
    }
  }
  const big = new Uint32Array(W * S * H * S);
  for (let y = 0; y < H * S; y++) for (let x = 0; x < W * S; x++) big[y * W * S + x] = px[((y / S) | 0) * W + ((x / S) | 0)];
  writeFileSync(`runs/slot-${f}-${slot}-${name}.png`, encodePng(big, W * S, H * S, 1));
  console.log(`${name}: banks ${banks.map((b) => (b >> 10).toString(16)).join(' ')}`);
}
