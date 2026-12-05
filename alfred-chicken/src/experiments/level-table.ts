/**
 * The level table in PRG bank 0 (the loader $D05C: X = level $AB): header pointer lo $83B9,X,
 * hi $83D1,X, the map's bank $83E9,X (→ $AC). Header: [0] → JSR $CE3B, [1..2] map pointer ($25/$26),
 * [3] width shift (row length $23 = 8 << n), [4] → $24.
 *   node --experimental-strip-types --no-warnings src/experiments/level-table.ts
 */
import { romFile } from '../rom.ts';
const rom = romFile();
const prg = rom.subarray(16, 16 + rom[4] * 0x4000);
const bank0 = (a: number) => prg[a - 0x8000];
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
for (let x = 0; x < 24; x++) {
  const ptr = bank0(0x83b9 + x) | (bank0(0x83d1 + x) << 8);
  const bank = bank0(0x83e9 + x);
  const hd = Array.from({ length: 8 }, (_, i) => h(bank0(ptr + i)));
  const map = bank0(ptr + 1) | (bank0(ptr + 2) << 8);
  console.log(`level ${h(x)}: header $${h(ptr, 4)} bank ${bank} [${hd.join(' ')}] map $${h(map, 4)} width ${8 << bank0(ptr + 3)} $24=${bank0(ptr + 4)}`);
}
