/**
 * The object records of a scene (STATUS §4): the pointer `$B3D6 + 2 × scene` (read at `$E1F9` with
 * Y = `$0502`), then 4 bytes per map column c (`$051B` = c, `$E203-$E219`). In RAM, `$0600,c` holds the
 * column's object kind (`$05A7`, the handler `$E279 + 2 × kind`, its trigger mask `$E2EF,kind`) and
 * `$0700,c` its parameter (`$05A9`); record byte 1 → `$05A8`, byte 3 → `$05AA` (`$E21B-$E226`).
 * Prints each column with a nonzero kind, both from the ROM records (bank 0 and 1) and from RAM 30
 * frames into the field (--ram, the first scene only; the PRG bank 1 reading with --bank1: noise).
 *   node --experimental-strip-types --no-warnings src/experiments/end-5-records.ts <scene,…> [--ram] [--bank1]
 */
import { romFile } from '../rom.ts';
import { intoLevel } from '../visit.ts';
import { flag, positional } from '../../libs/kit/src/experiments/args.ts';

const scenes = (positional()[0] ?? '5').split(',').map(Number);
const prg = romFile().subarray(16, 16 + 0x10000);
const hx = (v: number, w = 2) => v.toString(16).padStart(w, '0');
const handler = (k: number) => hx(prg[0x6279 + 2 * (k & 0x7f)] | (prg[0x627a + 2 * (k & 0x7f)] << 8), 4);
for (const n of scenes) {
const width = prg[0x24b9 + n] || 64; // `$A4B9,X`
for (const bank of flag('bank1') ? [0, 1] : [0]) {
  const o = bank * 0x8000 + 0x33d6 + 2 * n;
  const ptr = prg[o] | (prg[o + 1] << 8);
  const at = bank * 0x8000 + (ptr - 0x8000);
  const rows: string[] = [];
  for (let c = 0; c < width; c++) {
    const r = prg.subarray(at + 4 * c, at + 4 * c + 4);
    if (r[0]) rows.push(`  col ${c} (x ${c * 8}): ${[...r].map((b) => hx(b)).join(' ')} → $${handler(r[0])}`);
  }
  console.log(`bank ${bank}: scene ${n} records at $${hx(ptr, 4)}, width ${width}:\n${rows.join('\n')}`);
}
}
if (flag('ram')) {
const n = scenes[0];
const run = intoLevel(n, { walk: false });
let f = 470;
while (run.m.ram[0x501] !== n && f < 3000) run.to(++f);
run.to(f + 30);
const ram = run.m.ram;
const rows: string[] = [];
for (let c = 0; c < 256; c++) if (ram[0x600 + c]) rows.push(`  col ${c}: kind ${hx(ram[0x600 + c])} param ${hx(ram[0x700 + c])} → $${handler(ram[0x600 + c])}`);
console.log(`RAM on frame ${f + 30}: $0583-$058A ${[...ram.subarray(0x583, 0x58b)].map((b) => hx(b)).join(' ')}\n${rows.join('\n')}`);
}
