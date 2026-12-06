/**
 * The decoder against the game's own column builder, every column of every world: the machine in
 * play on the level (visit.ts), then for each column c and each half (left/right 8 px) the game's
 * `$A56E` (bank $1D, the routine its scroll calls, `$A6EA`) is called with `$E6/$E7` = c, `$07A3`
 * bit 3 = the half, the world `$CA` and the room flag `$061D`, and its buffers — the 28 tiles at
 * `$0542-$055D` (top down, written to the nametable column by `$A3C6`) and the 8 attribute bytes at
 * `$0582-$0589` — are compared with level.ts/render.ts' decode of that column.
 *
 *   node --experimental-strip-types --no-warnings src/check-columns.ts <level 1-3> <ca> <c0> <c1> [--inside]
 * CA 1 builds only the top 7 blocks (`$A5A7`), CA 3 only the bottom 7 (`$A578-$A588`).
 */
import { Visit } from './visit.ts';
import { stripBank, mapPointer } from './level.ts';
import { tilesOf } from './render.ts';
import type { Machine } from '../libs/kit/src/machine.ts';

/** Run the subroutine at `addr` on the CPU alone (no PPU, no NMI) until it returns. */
export function call(m: Machine, addr: number) {
  const c = m.cpu as unknown as { pc: number; s: number; step(): number };
  const pc = c.pc, s = c.s;
  // A JSR's push: the return address − 1, high byte first. $FFFE + 1 = $FFFF is the sentinel.
  m.ram[0x100 + c.s] = 0xff; c.s = (c.s - 1) & 255;
  m.ram[0x100 + c.s] = 0xfe; c.s = (c.s - 1) & 255;
  c.pc = addr;
  for (let i = 0; i < 2e6 && c.pc !== 0xffff; i++) c.step();
  if (c.pc !== 0xffff) throw new Error(`$${addr.toString(16)} did not return`);
  c.pc = pc;
  c.s = s;
}

const a = process.argv.slice(2);
const [level, ca, c0, c1] = a.slice(0, 4).map(Number);
const inside = a.includes('--inside');
const v = new Visit(level as 1 | 2 | 3);
const m = v.m;
const r = m.ram;
const keep = r.slice();
const bank = stripBank(ca, inside);
const map = mapPointer(ca, level - 1);
const t = tilesOf(map, bank, c0, c1);
let tilesBad = 0, attrBad = 0, cols = 0;
const firstBad: string[] = [];
// CA 1 (offices) builds the top strip only, its map rows 0-13 at buffer (and nametable) rows 8-21;
// CA 3 (corridors) the bottom one only, map rows 14-25 at rows 6-17 (rooms.ts `rows`).
const rows = ca === 1 ? [0, 14] : ca === 3 ? [14, 26] : [0, 28];
const shift = ca === 1 ? 8 : ca === 3 ? -8 : 0;
for (let c = c0; c < c1; c++) {
  for (const half of [0, 1]) {
    r.set(keep);
    r[0x526] = level - 1;
    r[0xca] = ca;
    r[0x61d] = inside ? 1 : 0;
    r[0x61e] = 0;
    r[0xe6] = c & 255;
    r[0xe7] = c >> 8;
    r[0x7a3] = half ? 8 : 0;
    // The sewer's switched strips (`$A80F-$A858`, table `$E198`) as on entering it: `$DEEE-$DEF6`
    // clears their flags `$04F0-$0516`.
    if (ca === 2) r.fill(0, 0x4f0, 0x517);
    call(m, 0xa56e);
    const x = (c - c0) * 2 + half;
    for (let y = rows[0]; y < rows[1]; y++) {
      if (r[0x542 + y + shift] !== t.tiles[y * t.w + x]) {
        tilesBad++;
        if (firstBad.length < 12) firstBad.push(`col ${c} half ${half} row ${y}: game ${r[0x542 + y + shift].toString(16)} ours ${t.tiles[y * t.w + x].toString(16)}`);
      }
    }
    // The attribute bytes: nametable row n's palette is byte n >> 2 of `$0582-$0589`, its top or
    // bottom quadrant by n & 2 (bits 2-3 / 6-7 for the right column, `$0598` = 0; 0-1 / 4-5 for the
    // left one) — for each map row shown, at its nametable row y + shift.
    for (let y = rows[0]; y < rows[1]; y += 2) {
      const n = y + shift;
      const g = r[0x582 + (n >> 2)];
      const sh = (r[0x598] ? 0 : 2) + (n & 2 ? 4 : 0);
      const game = (g >> sh) & 3, ours = t.pals[y * t.w + x];
      if (game !== ours) {
        attrBad++;
        if (firstBad.length < 12) firstBad.push(`col ${c} half ${half} map row ${y}: game palette ${game} ours ${ours}`);
      }
    }
  }
  cols++;
}
console.log(`level ${level} CA ${ca}${inside ? ' (rooms, $061D)' : ''} map ${map[0]}:${map[1].toString(16)} strips bank ${bank.toString(16)}: columns ${c0}-${c1 - 1} (${cols}), tiles differ ${tilesBad}, attribute groups differ ${attrBad}`);
for (const s of firstBad) console.log('  ' + s);
