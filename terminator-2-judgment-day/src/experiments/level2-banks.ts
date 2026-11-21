// §49 (§53: any span — [from] [to]): the CHR banks level 2 never shows (any of the PPU's 8 slots on any line, every frame of the TAS's level 2,
// 9 010-12 400) — room for the boss's bike tiles, lent while $06F8 = 1 — and which objects use sprite palette 3 there
// (OAM entries of palette 3: slot kind by the lay hook, tile, frame count).
//   node --experimental-strip-types --no-warnings src/experiments/level2-banks.ts [from] [to]
import { Run } from '../run.ts';

const SITES = new Set([0x81b9, 0x81f7, 0x8259, 0x82a7, 0x831f, 0x835d, 0x83bf, 0x840e, 0x8470, 0x84da, 0x855d, 0x85ac].map((s) => s + 9));
const run = new Run(), m = run.m, r = m.ram, size = m.cart.chr.length / 0x400;
const used = new Set<number>(), pal3 = new Map<string, number>();
let slot = -1;
const kindOf = new Map<number, number>();
m.hooks.exec = (pc) => {
  if (m.peek(0x80c6) !== 0xa0 || m.peek(0x80c8) !== 0xb1) return;
  if (pc === 0x80c6) slot = m.cpu.x;
  if (SITES.has(pc)) kindOf.set(m.cpu.x, slot === 0 ? -1 : r[0x547 + slot]);
};
const [A, B, LV] = [Number(process.argv[2] ?? 9010), Number(process.argv[3] ?? 12400), Number(process.argv[4] ?? 1)];
run.to(A - 1);
for (let f = A; f <= B; f++) {
  kindOf.clear();
  run.to(f);
  const lines = (m.ppu as unknown as { snapshot(): { chrLines?: number[][] } }).snapshot().chrLines ?? [];
  for (const l of lines) if (l) for (const o of l) used.add((o / 0x400) % size);
  for (let i = 0; i < 64; i++) {
    if (r[0x200 + i * 4] >= 0xef || (r[0x202 + i * 4] & 3) !== 3) continue;
    const k = `kind ${kindOf.get(i * 4)?.toString(16) ?? '?'} tile ${r[0x201 + i * 4].toString(16)}`;
    pal3.set(k, (pal3.get(k) ?? 0) + 1);
  }
}
const free = Array.from({ length: size }, (_, b) => b).filter((b) => !used.has(b));
console.log(`banks never shown ${A}-${B} (${free.length} of ${size}): ${free.map((b) => b.toString(16)).join(' ')}`);
console.log(`palette 3 there: ${[...pal3].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} x${n}`).join(', ')}`);
