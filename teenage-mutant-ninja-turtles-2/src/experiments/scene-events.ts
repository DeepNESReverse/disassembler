/**
 * The scenes' camera events as `$80EA`-`$815E` (PRG $0C0EA, the bank at $8000 while it runs) reads
 * them: `$836F` + 2 × scene → a list of 4-byte entries, the next one `$061A`, `$FF` ends it:
 *   [screen, pixel, kind, argument] — taken once the camera `$B4:$B1` is on that screen at or past
 *   that pixel. Kind 0: the background's two 2 KB banks from `$8357` + 2 × argument (`$2A`, `$2B`);
 *   1: `JSR $D413` with the argument (a palette, STATUS §4); 2 and 4: a new block set, tiles and
 *   attributes from `$836B` + 2 × argument (`$9A`, `$76`); others: `$7C` = 0, `$065F` = 1.
 *   node --experimental-strip-types --no-warnings src/experiments/scene-events.ts
 */
import { prg } from '../level.ts';

const at = (cpu: number) => 0x0c000 + (cpu - 0x8000);
const word = (o: number) => prg[o] | (prg[o + 1] << 8);
const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
for (let s = 0; s < 12; s++) {
  const list = at(word(at(0x836f) + 2 * s));
  const out: string[] = [];
  for (let i = 0; i < 40; i++) {
    const e = [...prg.subarray(list + 4 * i, list + 4 * i + 4)];
    if (e[0] === 0xff) break;
    const x = e[0] * 256 + e[1];
    let what = `kind ${e[2]} arg ${h(e[3])}`;
    if (e[2] === 0) what = `banks ${h(prg[at(0x8357) + 2 * e[3]])}/${h(prg[at(0x8358) + 2 * e[3]])}`;
    if (e[2] === 1) what = `palette ${h(e[3])}`;
    if (e[2] === 2 || e[2] === 4) what = `blocks(${e[2]}) tiles $${h(word(at(0x836b) + 4 * e[3]), 4)} attrs $${h(word(at(0x836d) + 4 * e[3]), 4)}`;
    out.push(`@${x} ${what}`);
  }
  console.log(`scene ${s} ($${h(word(at(0x836f) + 2 * s), 4)}): ${out.join('; ')}`);
}
