// §40: are the bike screen's face-and-hands sprites' tiles its own? Their CHR places (8 x 8 sprites, table $1000)
// against everything drawn — background (each line's banks, by the scroll) and sprites — over the TAS and over the
// attract sequence left alone, outside the bike's own frames. If none is seen elsewhere, they can be repainted.
//   node --experimental-strip-types --no-warnings src/experiments/bike-sprite-tiles.ts [step]
import { Run } from '../run.ts';
import { SCREENS, stillScreen } from '../screen/t2-screens.ts';
import { spriteTiles } from '../screen/screen.ts';
import { screenOn } from '../screen/title-split.ts';

const step = Number(process.argv[2] ?? 6);
const s = SCREENS.bike, sc = stillScreen(s);
const want = new Set<number>();
for (let n = 0; n < 64; n++) {
  const y = sc.oam[n * 4] + 1, a = sc.oam[n * 4 + 2];
  if (y < 0xf0 && (a & 3) === 3) for (const t of spriteTiles(sc, sc.oam[n * 4 + 1])) want.add(t);
}
console.log(`${want.size} tiles of the bike's palette-3 sprites`);
const seenAt = new Map<number, number>();
for (const idle of [false, true]) {
  const run = new Run(), m = run.m, size = m.cart.chr.length;
  if (idle) for (let f = 1012; f < run.pads.length; f++) run.pads[f] = 0;
  const end = idle ? 9000 : run.pads.length;
  for (let f = step; f < end; f += step) {
    run.to(f);
    if (screenOn(m.ram, s.banks)) continue;
    const snap = (m.ppu as unknown as { snapshot(): { nametables: Uint8Array; ctrl: number; oam: Uint8Array; chrLines?: number[][] } }).snapshot();
    const lines = snap.chrLines; if (!lines) continue;
    const mx = m as unknown as { lineX: Int16Array; lineY: Int16Array };
    const note = (addr: number) => { if (want.has(addr) && !seenAt.has(addr)) seenAt.set(addr, idle ? -f : f); };
    const bg = snap.ctrl & 0x10 ? 0x1000 : 0;
    for (let l = 0; l < 240; l += 4) {
      const banks = lines[l]; if (!banks) continue;
      const Y = ((mx.lineY[l] % 480) + 480) % 480, nty = Y >= 240 ? 1 : 0, row = (Y % 240) >> 3;
      for (let c = 0; c <= 32; c++) {
        const X = (mx.lineX[l] + c * 8) % 512, ntx = X >= 256 ? 1 : 0, col = (X % 256) >> 3;
        const addr = bg + snap.nametables[(nty * 2 + ntx) * 1024 + row * 32 + col] * 16;
        note((banks[addr >> 10] + (addr & 0x3ff)) % size);
      }
    }
    const tall = (snap.ctrl & 0x20) !== 0;
    for (let n = 0; n < 64; n++) {
      const y = snap.oam[n * 4]; if (y >= 0xef) continue;
      const t = snap.oam[n * 4 + 1], banks = lines[Math.min(239, y + 1)]; if (!banks) continue;
      const addrs = tall ? [((t & 1) * 0x1000) + (t & 0xfe) * 16, ((t & 1) * 0x1000) + ((t & 0xfe) + 1) * 16] : [(snap.ctrl & 8 ? 0x1000 : 0) + t * 16];
      for (const a of addrs) note((banks[a >> 10] + (a & 0x3ff)) % size);
    }
  }
}
console.log(`${seenAt.size} of them seen elsewhere`, [...seenAt].slice(0, 10).map(([a, f]) => `${a.toString(16)} at ${f < 0 ? `attract ${-f}` : f}`).join(', '));
