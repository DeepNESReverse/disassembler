// §57: the tile numbers the ending's red picture never puts in its nametable (the picture and the chain's upper links in
// rows 28-29, scrolled in as he sinks) over all its frames (the TAS to its end, then no pad: 45 799 on until the banks change) —
// the numbers free for a new face (build-edits.ts's `free` file for the ending). All four nametables: the steel he
// sinks into is NT1's, and counting NT0/NT2 alone once gave its numbers to the face. → runs/ending-free.json
//   node --experimental-strip-types --no-warnings src/experiments/ending-free.ts
import { writeFileSync } from 'node:fs';
import { Run } from '../run.ts';

const run = new Run(), m = run.m, r = m.ram;
const used = new Set<number>(), spriteChr = new Set<number>();
let bgAt = (n: number) => n;
let frames = 0;
run.to(45790);
for (let f = 45791; f < 50000; f++) {
  run.to(f);
  if (r[0xb1] !== 0x5e || r[0xb2] !== 0x60) { if (frames) break; continue; }
  frames++;
  const snap = (m.ppu as unknown as { snapshot(): { nametables: Uint8Array; oam: Uint8Array; ctrl: number; chrLines: number[][] } }).snapshot();
  const nts = snap.nametables, slots = snap.chrLines[100];
  // (the steel below him is sprites — their CHR is bank $61, the same as BG numbers $C0-$FF: those are not free)
  const at = (a: number) => slots[a >> 10] + (a & 1023);
  bgAt = (n: number) => at((snap.ctrl & 0x10 ? 0x1000 : 0) + n * 16);
  for (let k = 0; k < 64; k++) {
    if (snap.oam[k * 4] >= 0xef) continue;
    const t = snap.oam[k * 4 + 1];
    const tiles = snap.ctrl & 0x20 ? [(t & 1) * 0x1000 + (t & 0xfe) * 16, (t & 1) * 0x1000 + (t | 1) * 16] : [(snap.ctrl & 8 ? 0x1000 : 0) + t * 16];
    for (const a of tiles) spriteChr.add(at(a));
  }
  // (all four: the molten steel below him is NT1's, shown from the split down — $DC-$E7)
  for (const nt of [0, 1, 2, 3]) for (let i = 0; i < 960; i++) used.add(nts[nt * 1024 + i]);
}
const free = Array.from({ length: 256 }, (_, t) => t).filter((t) => t > 0 && !used.has(t) && !spriteChr.has(bgAt(t)));
writeFileSync('runs/ending-free.json', JSON.stringify(free));
console.log(`${frames} frames of the picture; ${used.size} numbers used, ${free.length} free → runs/ending-free.json`);
