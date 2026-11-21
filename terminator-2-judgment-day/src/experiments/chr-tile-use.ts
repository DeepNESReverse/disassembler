// §40: which of a screen's canvas tiles (by their place in CHR ROM) the rest of the game also draws — every
// `step` frames of the TAS outside the screen's own frames: the background's tiles of all four nametables (by
// the banks of the line each row is drawn on) and the sprites' tiles. A tile seen elsewhere must not be repainted.
//   node --experimental-strip-types --no-warnings src/experiments/chr-tile-use.ts <canvas dir> <skip from-to> [step]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Run } from '../run.ts';

const dir = process.argv[2];
// Frames to leave out (the screen itself and any repeat of it): "a-b,c-d".
const skips = process.argv[3].split(',').map((r) => r.split('-').map(Number));
const step = Number(process.argv[4] ?? 8);
const cv = JSON.parse(readFileSync(resolve(dir, 'canvas.json'), 'utf8')) as { addresses: Record<string, number[]> };
// canvas.json's "addresses": tile key -> its CHR addresses (cells "c<tile>", sprites "s<n>").
const want = new Map<number, string[]>();
for (const [k, list] of Object.entries(cv.addresses)) for (const a of list) want.set(a, [...(want.get(a) ?? []), k]);
const run = new Run();
const size = run.m.cart.chr.length;
const seen = new Map<number, number[]>();
const end = run.pads.length;
for (let f = step; f < end; f += step) {
  if (skips.some(([s0, s1]) => f >= s0 && f <= s1)) continue;
  run.to(f);
  const s = (run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array; ctrl: number; oam: Uint8Array; chrLines?: number[][] } }).snapshot();
  const lines = s.chrLines; if (!lines) continue;
  const bg = s.ctrl & 0x10 ? 0x1000 : 0;
  const note = (a: number) => { if (want.has(a)) { const l = seen.get(a) ?? []; if (l.length < 3) l.push(f); seen.set(a, l); } };
  // Only what is on the screen: each line's place in the 512 x 480 nametable plane (the PPU's scroll per line).
  const mx = run.m as unknown as { lineX: Int16Array; lineY: Int16Array };
  for (let l = 0; l < 240; l += 4) {
    const banks = lines[l]; if (!banks) continue;
    const Y = ((mx.lineY[l] % 480) + 480) % 480, nty = Y >= 240 ? 1 : 0, row = (Y % 240) >> 3;
    for (let c = 0; c <= 32; c++) {
      const X = (mx.lineX[l] + c * 8) % 512, ntx = X >= 256 ? 1 : 0, col = (X % 256) >> 3;
      const t = s.nametables[(nty * 2 + ntx) * 1024 + row * 32 + col], addr = bg + t * 16;
      note((banks[addr >> 10] + (addr & 0x3ff)) % size);
    }
  }
  const tall = (s.ctrl & 0x20) !== 0;
  for (let n = 0; n < 64; n++) {
    const y = s.oam[n * 4]; if (y >= 0xef) continue;
    const t = s.oam[n * 4 + 1], banks = lines[Math.min(239, y + 1)]; if (!banks) continue;
    const addrs = tall ? [((t & 1) * 0x1000) + (t & 0xfe) * 16, ((t & 1) * 0x1000) + ((t & 0xfe) + 1) * 16] : [(s.ctrl & 8 ? 0x1000 : 0) + t * 16];
    for (const a of addrs) note((banks[a >> 10] + (a & 0x3ff)) % size);
  }
}
const shared = [...seen].map(([a, fr]) => ({ address: a, keys: want.get(a), frames: fr }));
writeFileSync(resolve(dir, 'shared.json'), JSON.stringify(shared));
console.log(`${shared.length} of ${want.size} canvas tiles seen elsewhere`, shared.slice(0, 8).map((x) => `${x.keys} at ${x.frames}`).join('; '));
