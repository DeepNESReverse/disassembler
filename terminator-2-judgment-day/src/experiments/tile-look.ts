// Print CHR tiles as text (. 1 2 3) and look for a tile's twins in other banks.
//   node --experimental-strip-types --no-warnings src/experiments/tile-look.ts <bank:tile,...> [search banks]
import { romFile } from '../rom.ts';
const rom = romFile(); const chr = 16 + rom[4] * 16384;
const tile = (b: number, t: number) => rom.subarray(chr + b * 1024 + t * 16, chr + b * 1024 + t * 16 + 16);
const text = (d: Uint8Array) => Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
  const v = ((d[y] >> (7 - x)) & 1) | (((d[y + 8] >> (7 - x)) & 1) << 1); return '.123'[v]; }).join(''));
const list = process.argv[2].split(',').map((s) => s.split(':').map((v) => parseInt(v, 16)));
const rows = list.map(([b, t]) => text(tile(b, t)));
console.log(list.map(([b, t]) => `${b.toString(16)}:${t.toString(16)}`.padEnd(9)).join(' '));
for (let y = 0; y < 8; y++) console.log(rows.map((r) => r[y].padEnd(9)).join(' '));
if (process.argv[3]) {
  const want = tile(list[0][0], list[0][1]);
  for (const b of process.argv[3].split(',').map((v) => parseInt(v, 16))) for (let t = 0; t < 64; t++)
    if (tile(b, t).every((v, i) => v === want[i])) console.log(`twin: ${b.toString(16)}:${t.toString(16)}`);
}
