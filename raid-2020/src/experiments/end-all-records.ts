/**
 * The per-column object records of a scene (STATUS §4; loader `$D1EE`): `$B3D6,X×2` (bank 0) points
 * to one 4-byte record per map column (count `$A4B9,X` = the map's width in tiles): byte 0 = kind
 * (→ `$0600,col`), byte 1 → `$05A8` (row/flags), byte 2 → `$0700,col` / `$05A9`, byte 3 → `$05AA`.
 * The trigger loop `$E1ED` runs kind's handler `$E279+2×(kind&$7F)` (kinds ≥ $3B → kind 2) when
 * `$E2EF,kind` AND the trigger `$05D7` (1 the hero's column `$0508`, 2 a column scrolled in, 4 `$FC`&`$FD`,
 * 8 `$05EB`, $10 `$B8`, $80 `$05DB`) is set.
 *   end-all-records.ts <scene 1-14>
 */
import { romFile } from '../rom.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';

const rom = romFile();
const prg = rom.subarray(16, 16 + rom[4] * 0x4000);
const b0 = (a: number) => prg[a & 0x7fff];
const s = Number(positional()[0] ?? 2);
const w = prg[0x24b9 + s];
const p = b0(0xb3d6 + 2 * s) | (b0(0xb3d7 + 2 * s) << 8);
const handler = (k: number) => {
  const kk = (k & 0x7f) >= 0x3b ? 2 : k & 0x7f;
  return b0(0xe279 + 2 * kk) | (b0(0xe27a + 2 * kk) << 8);
};
const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
console.log(`scene ${s}: records at $${h(p, 4)}, width ${w} tiles`);
for (let c = 0; c < (w || 64); c++) {
  const r = [0, 1, 2, 3].map((i) => b0(p + 4 * c + i));
  if (!r[0]) continue;
  const k = r[0] & 0x7f;
  console.log(
    `col ${String(c).padStart(3)} (x ${c * 8}): ${r.map((v) => h(v)).join(' ')}  kind $${h(k)} handler $${h(handler(r[0]), 4)} mask $${h(b0(0xe2ef + k))}`,
  );
}
