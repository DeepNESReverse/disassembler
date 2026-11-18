/**
 * The scene tables of the fixed bank, as `$DDBB`-`$DE4F` reads them (STATUS §4): per scene `$0042`,
 * the header `$ECE8 + 2 × scene` (bytes 0-2 to `$9E`, `$9F`, `$99`, then a screen number a byte),
 * the screen's layout word `$EDD6 + 2 × screen`, and the block set `$EEB0 + scene` → `$EEBC + 4 × set`
 * (block tiles `$9A`, attributes `$76`).
 *   node --experimental-strip-types --no-warnings src/experiments/scene-tables.ts
 */
import { romFile } from '../rom.ts';

const file = romFile();
const prg = file.subarray(16, 16 + file[4] * 0x4000);
const fixed = (a: number) => prg[0x3e000 + (a - 0xe000)];
const word = (a: number) => fixed(a) | (fixed(a + 1) << 8);
const h = (v: number, n = 4) => v.toString(16).padStart(n, '0');

for (let s = 0; s < 12; s++) {
  const head = word(0xece8 + 2 * s);
  const next = s < 11 ? word(0xece8 + 2 * (s + 1)) : head + 40;
  const bytes: number[] = [];
  for (let a = head; a < Math.min(next, head + 64); a++) bytes.push(fixed(a));
  const set = fixed(0xeeb0 + s);
  console.log(
    `scene ${s}: header $${h(head)} [${bytes.slice(0, 3).map((b) => h(b, 2)).join(' ')}] screens ${bytes
      .slice(3)
      .map((b) => h(b, 2))
      .join(' ')} | set ${set}: tiles $${h(word(0xeebc + 4 * set))} attr $${h(word(0xeebe + 4 * set))}`,
  );
}
const used = new Set<number>();
for (let n = 0; n < 0x60; n++) used.add(word(0xedd6 + 2 * n));
console.log(`layout words: ${[...Array(0x6d).keys()].map((n) => `${h(n, 2)}:${h(word(0xedd6 + 2 * n))}`).join(' ')}`);
