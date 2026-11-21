// The steel mill's tile flags as text (the flags' table is the area's sixth, $A300 in bank 11): every
// tile row that holds molten metal (bit 6, 'L') with the rows round it; '#' floor (bit 7), '/' a
// slope ($81), 's' $20, 'a' $A0, '.' nothing.
//   node --experimental-strip-types --no-warnings src/experiments/lava-map.ts
import { area, prg, tileAt } from '../level.ts';
const a = area(0);
const flags = (tx: number, ty: number) => prg[a.tables[5] + tileAt(a, tx, ty).tile];
const W = a.cols * 2, H = a.rows * 2;
console.log(`flags table prg ${a.tables[5].toString(16)}; ${W}x${H} tiles`);
const ch = (v: number) => (v & 0x40 ? 'L' : v === 0x81 ? '/' : v & 0x80 ? '#' : v === 0x20 ? 's' : v === 0xa0 ? 'a' : v ? '?' : '.');
const rows = new Set<number>();
for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (flags(tx, ty) & 0x40) for (let d = -4; d <= 1; d++) rows.add(ty + d);
let lava = 0;
for (const ty of [...rows].filter((y) => y >= 0 && y < H).sort((p, q) => p - q)) {
  let s = ''; for (let tx = 0; tx < W; tx++) { const v = flags(tx, ty); s += ch(v); if (v & 0x40) lava++; }
  console.log(`${String(ty).padStart(3)} ${s}`);
}
console.log(`molten tiles: ${lava}; tiles by flags:`, JSON.stringify(Object.fromEntries([0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa, 0xfb].map((t) => [t.toString(16), prg[a.tables[5] + t].toString(16)]))));
