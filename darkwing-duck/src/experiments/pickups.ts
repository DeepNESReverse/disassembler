/**
 * The things Darkwing picks up in the run, and what each changes: for every slot whose picture
 * `$0420,X` is one of the items' (the list kinds `$10-$1E` give `$1C-$28`, src/objects.ts) and that
 * goes away (`$04D0,X` bit 7 cleared, or another picture) within 24 px of Darkwing, the RAM cells
 * outside the object arrays (`$0400-$05AF`) and the sprite page that differ between the frame before
 * and 4 frames after, with both values.
 *   node --experimental-strip-types --no-warnings src/experiments/pickups.ts [from] [to]
 */
import { Run } from '../run.ts';

const [from = 1000, to = 38650] = process.argv.slice(2).map(Number);
const ITEM = new Set([0x1c, 0x1d, 0x1e, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28]);
const run = new Run();
run.to(from - 1);
const r = run.m.ram;
const hist: Uint8Array[] = [];
const pending: { f: number; s: number; pic: number; before: Uint8Array }[] = [];
const skip = (a: number) => a < 0x10 || (a >= 0x100 && a < 0x200) || (a >= 0x200 && a < 0x300) || (a >= 0x400 && a < 0x5b0);
let prev = r.slice();
for (let f = from; f <= to; f++) {
  run.to(f);
  hist.push(prev);
  if (hist.length > 8) hist.shift();
  for (let s = 1; s < 16; s++) {
    const pic = prev[0x420 + s];
    if (!(prev[0x4d0 + s] & 0x80) || !ITEM.has(pic)) continue;
    const gone = !(r[0x4d0 + s] & 0x80) || r[0x420 + s] !== pic;
    if (!gone) continue;
    const dx = Math.abs(prev[0x500 + s] * 256 + prev[0x4f0 + s] - (prev[0x500] * 256 + prev[0x4f0]));
    const dy = Math.abs(prev[0x520 + s] * 240 + prev[0x510 + s] - (prev[0x520] * 240 + prev[0x510]));
    if (dx > 24 || dy > 32) continue;
    pending.push({ f, s, pic, before: prev.slice() });
  }
  for (const p of pending.filter((p) => p.f + 4 === f)) {
    const d: string[] = [];
    for (let a = 0; a < 0x800; a++) if (!skip(a) && p.before[a] !== r[a]) d.push(`${a.toString(16)}:${p.before[a].toString(16)}>${r[a].toString(16)}`);
    console.log(`frame ${p.f} slot ${p.s} picture ${p.pic.toString(16)} now ${r[0x420 + p.s].toString(16)}: ${d.join(' ')}`);
  }
  prev = r.slice();
}
