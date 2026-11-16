/**
 * Each sprite's slot (STATUS §22): the drawing routines at `$845A` and on read the object's mirror
 * byte `$0527,X` before laying its sprites — the read's X is the slot. Per kind `$0547` named (or all),
 * its first frames in a slot over a stretch: place on the screen, the sprites laid after its read and
 * by which PC.
 *   node --experimental-strip-types --no-warnings src/experiments/oam-slots.ts <from> <to> [kind hex,…]
 */
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 2500);
const to = Number(process.argv[3] ?? from);
const want = process.argv[4]?.split(',').map((h) => parseInt(h, 16));
const run = new Run();
run.to(from - 1);
const m = run.m;
let slot = -1;
let per = new Map<number, string[]>();
m.hooks.read = (a) => {
  if (a >= 0x527 && a < 0x547 && !((a - 0x527) & 1)) slot = a - 0x527;
};
m.hooks.write = (a, v) => {
  if (a >= 0x200 && a < 0x300 && (a & 3) === 3) (per.get(slot) ?? per.set(slot, []).get(slot)!).push(`${m.cpu.pc.toString(16)}:${v}`);
};
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
const told = new Map<number, number>();
for (let f = from; f <= to; f++) {
  per = new Map();
  run.to(f);
  const cx = w(0xc4) + 16, cy = w(0xc6);
  for (let s = 2; s < 0x20; s += 2) {
    const k = m.ram[0x547 + s];
    if (!k || (want && !want.includes(k)) || (told.get(k) ?? 0) >= Number(process.env.N ?? 3) || !(per.get(s)?.length)) continue;
    told.set(k, (told.get(k) ?? 0) + 1);
    const l = per.get(s) ?? [];
    console.log(`${f} slot ${s.toString(16)} kind ${k.toString(16)} screen ${w(0x427 + s) - cx},${w(0x447 + s) - cy} hp ${m.ram[0x4e7 + s]} state ${m.ram[0x5a8 + s].toString(16)} $0527 ${m.ram[0x527 + s].toString(16)}: ${l.length} sprites ${l.slice(0, Number(process.env.S ?? 6)).join(' ')}`);
  }
}
