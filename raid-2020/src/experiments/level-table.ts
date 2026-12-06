/**
 * The level tables in bank 0 the level start `$D032` reads (X = the scene `$0501`, or 2 × it `$0502`):
 * the map pointer `$A46E,X*2` (to `$8556`: bit 15 clear = the map lies in bank 1 at pointer | $8000),
 * `$A49B,X`, `$A4AA,X`, `$A4B9,X`, and each map's 3-byte header (byte 0 → `$03EB`, never read; width in
 * tiles → `$03EC`; height in tiles → `$03ED`) and where its attribute bytes start (`$03D2`).
 *   node --experimental-strip-types --no-warnings src/experiments/level-table.ts
 */
import { romFile } from '../rom.ts';

const rom = romFile();
const prg = rom.subarray(16, 16 + 0x10000);
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
/** A bank-0 CPU address's byte. */
const b0 = (a: number) => prg[a - 0x8000];
for (let x = 0; x <= 15; x++) {
  const p = b0(0xa46e + 2 * x) | (b0(0xa46f + 2 * x) << 8);
  const bank = p & 0x8000 ? 0 : 1;
  const off = bank * 0x8000 + ((p | 0x8000) - 0x8000);
  const [b, w, hh] = [prg[off], prg[off + 1], prg[off + 2]];
  const attr = off + 3 + w * hh;
  console.log(`level ${x}: map $${h(p, 4)} (bank ${bank}, prg ${h(off, 5)}) header ${h(b)} w ${w} h ${hh} (${w * 8}×${hh * 8} px), attributes prg ${h(attr, 5)} ${(w + 3) >> 2}×${(hh + 3) >> 2}, ends ${h(attr + ((w + 3) >> 2) * ((hh + 3) >> 2), 5)}` +
    ` | A49B ${h(b0(0xa49b + x))} A4AA ${h(b0(0xa4aa + x))} A4B9 ${h(b0(0xa4b9 + x))}`);
}
