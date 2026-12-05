/**
 * The stage table in PRG bank 0 ($C679: X = stage $93 * 2): pointer at $8263,X to a record:
 * the start [x lo, x hi, y lo, y hi, level, $0E] (x → $60/$61 and $94/$95, y → $5E/$5F and
 * $96/$97, level → $98 and pushed for the loader $D05C), then a count byte, then 6-byte entries of
 * the same shape (the places another level is entered from; 11 slots in the first four records).
 *   node --experimental-strip-types --no-warnings src/experiments/stage-table.ts
 */
import { romFile } from '../rom.ts';
const rom = romFile();
const prg = rom.subarray(16, 16 + rom[4] * 0x4000);
const b0 = (a: number) => prg[a - 0x8000];
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const entry = (p: number) => ({ x: b0(p) | (b0(p + 1) << 8), y: b0(p + 2) | (b0(p + 3) << 8), level: b0(p + 4), tail: b0(p + 5) });
const ptrs = Array.from({ length: 6 }, (_, s) => b0(0x8263 + 2 * s) | (b0(0x8264 + 2 * s) << 8));
ptrs.forEach((p, s) => {
  const end = ptrs[s + 1] ?? p + 0x19;
  const start = entry(p);
  const count = b0(p + 6);
  const rest: string[] = [];
  for (let q = p + 7; q + 6 <= end; q += 6) {
    const e = entry(q);
    rest.push(e.level || e.x || e.y ? `L${h(e.level)}@${e.x},${e.y}${e.tail === 0x0e ? '' : ` tail ${h(e.tail)}`}` : '-');
  }
  console.log(`stage ${s} ($${h(p, 4)}): start level ${h(start.level)} at ${start.x},${start.y}; count ${count}: ${rest.join(' ')}`);
});
