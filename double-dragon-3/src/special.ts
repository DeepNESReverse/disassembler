/**
 * The special screens (STATUS §4): a screen record whose byte 7 is ≥ 6 (none of the areas' screens: STATUS §4) is not a row table but a packed
 * stream the fixed bank's `$CD30`-`$CF30` unpacks straight into the nametables with rendering off.
 *
 * - The stream starts at the record's bytes 0-1. An address below `$8000` is read through `$2007` from
 *   the pattern tables (`$CEAF`: `$2006` twice, a dummy read, the byte), with R0 = byte 9 and R1 = byte
 *   9 + 2 (`$FEED`, 2 KB banks at `$1000`/`$1800` under the MMC3's A12 inversion): so from CHR-ROM at
 *   (byte 9 & $FE) × $400 + (address − `$1000`). An address at `$8000` or above is the PRG (`$FF1D`).
 * - The output starts at `$2000` and steps by one (`$CEE0`).
 * - Commands (`$CDC6`), a byte b:
 *   - b = 0, then c: c = 0 ends the stream (or returns from a call); c = `$2x` sets the output address to
 *     c:next; else c:next is a call — the stream there is unpacked, then this one goes on.
 *   - b = `$01-$3F`: one byte, written b times;
 *   - b = `$40-$7F`: (b & `$3F`) bytes copied as they come;
 *   - b = `$80-$BF`: w = b & `$3F`, h = next, one byte written w × h times;
 *   - b = `$C0-$FF`: w = b & `$3F`, h = next, the next w bytes written h times over.
 */
import { CHR, PRG, fixed, prgOf, screen } from './level.ts';

/** The four logical nametables ($2000-$2FFF, 1 KB each) as the stream leaves them (horizontal mirroring: $2400 = $2000, $2C00 = $2800). */
export function unpackSpecial(n: number): Uint8Array {
  const s = screen(n);
  const r = [...Array(8)].map((_, k) => fixed(0xc966 + 8 * n + k));
  const chrBase = (r[7] & 0xfe) * 0x400;
  const read = (a: number) => (a < 0x8000 ? CHR[chrBase + (a - 0x1000)] : PRG[prgOf(r[7], a)]);
  const vram = new Uint8Array(0x1000);
  let out = 0x2000;
  const put = (v: number) => {
    const a = out & 0xfff;
    vram[a & 0xbff] = v; // horizontal mirroring
    out++;
  };
  const run = (start: number, depth = 0) => {
    let p = start;
    const next = () => read(p++);
    for (let guard = 0; guard < 0x10000; guard++) {
      const b = next();
      if (b === 0) {
        const c = next();
        if (c === 0) return;
        if ((c & 0xf0) === 0x20) {
          out = (c << 8) | next();
          continue;
        }
        const lo = next();
        if (depth < 8) run((c << 8) | lo, depth + 1);
        continue;
      }
      const op = b & 0xc0;
      const k = b & 0x3f;
      if (op === 0x00) {
        const v = next();
        for (let i = 0; i < b; i++) put(v);
      } else if (op === 0x40) {
        for (let i = 0; i < k; i++) put(next());
      } else if (op === 0x80) {
        const h = next();
        const v = next();
        for (let i = 0; i < k * h; i++) put(v);
      } else {
        const h = next();
        const at = p;
        for (let j = 0; j < h; j++) {
          p = at;
          for (let i = 0; i < k; i++) put(next());
        }
      }
    }
  };
  run(s.rows);
  return vram;
}
