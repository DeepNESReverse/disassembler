/**
 * An object's 21 bytes over a stretch of the capture (STATUS §10: 9 slots from `$0326`, +1 the kind
 * | $80): for the slot that holds `kind`, each byte's changes — to find its health (the field a blow
 * takes down).
 *   node --experimental-strip-types --no-warnings src/experiments/slot-fields.ts <kind hex> <from> <to>
 */
import { readCapture } from '../capture.ts';

const kind = parseInt(process.argv[2], 16);
const [from, to] = process.argv.slice(3).map(Number);
const hist = new Map<string, string[]>();
const last = new Map<string, number>();
for (const c of readCapture()) {
  if (c.frame < from) continue;
  if (c.frame > to) break;
  for (let s = 0; s < 9; s++) {
    const b = 0x326 + 21 * s;
    if ((c.ram[b + 1] & 0x7f) !== kind) continue;
    for (let k = 0; k < 21; k++) {
      const key = `slot ${s} +${k}`;
      if (last.get(key) === c.ram[b + k]) continue;
      last.set(key, c.ram[b + k]);
      const l = hist.get(key) ?? [];
      l.push(`${c.frame}:${c.ram[b + k].toString(16)}`);
      hist.set(key, l);
    }
  }
}
for (const [k, l] of hist) if (l.length < Number(process.env.MOST ?? 40)) console.log(`${k} ×${l.length}: ${l.join(' ')}`);
