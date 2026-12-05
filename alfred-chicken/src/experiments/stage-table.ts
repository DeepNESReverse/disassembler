/**
 * The stage table in PRG bank 0 ($C679: X = stage $93 * 2): pointer at $8263,X to an entry
 * [0] → $60/$94, [1] → $61/$95, [2] → $5E/$96, [3] → $5F/$97, [4] → $98, [5] the map level
 * (pushed, then $D05C: the level table, level-table.ts), [6…] → read after.
 *   node --experimental-strip-types --no-warnings src/experiments/stage-table.ts [count]
 */
import { romFile } from '../rom.ts';
const rom = romFile();
const prg = rom.subarray(16, 16 + rom[4] * 0x4000);
const b0 = (a: number) => prg[a - 0x8000];
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const n = Number(process.argv[2] ?? 40);
for (let s = 0; s < n; s++) {
  const p = b0(0x8263 + 2 * s) | (b0(0x8264 + 2 * s) << 8);
  if (p < 0x8000 || p >= 0xc000) { console.log(`stage ${s}: pointer $${h(p, 4)} (end?)`); continue; }
  console.log(`stage ${h(s)}: $${h(p, 4)} [${Array.from({ length: 10 }, (_, i) => h(b0(p + i))).join(' ')}]`);
}
