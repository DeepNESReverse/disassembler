/**
 * Every object made over a stretch of the run: a write into a free slot's `$037B + slot` ($FF = free,
 * 30 slots, STATUS §3) of another value, with its type `$0579`, script `$053D`, the instruction and
 * its caller, the camera, the slot's world x/y as they stand one frame later, and the spawner's input
 * (`$05F5`-`$05FA`) with where it was read: the stage list's entry `$87/$88`, the template `$85/$86`
 * (PRG offsets), the generator `$034A + $7D`.
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/spawns.ts <from> <to>
 *   ONLY=C460,C966 — only those made from these return addresses (the spawner's caller)
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = Run.at(from);
const m = run.m;
const cpu = m.nes.cpu as unknown as { s: number };
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const ONLY = process.env.ONLY?.split(',');
const made: { f: number; slot: number; v: number; by: string; input: string }[] = [];
m.hooks.write = (a, v) => {
  if (a < 0x37b || a >= 0x37b + 30 || v === 0xff || m.ram[a] !== 0xff) return;
  // At `$80FE` the stack holds the bank pushed at `$80CD`, then the JSR's return, then its caller's.
  const ret = [2, 4].map((i) => {
    const lo = m.peek(0x100 + ((cpu.s + i) & 0xff));
    const hi = m.peek(0x100 + ((cpu.s + i + 1) & 0xff));
    return h(((hi << 8) | lo) + 1, 4);
  });
  if (ONLY && !ONLY.includes(ret[0])) return;
  const r = m.ram;
  const entry = m.prgOffset(r[0x87] | (r[0x88] << 8));
  const tpl = m.prgOffset(r[0x85] | (r[0x86] << 8));
  const input = `in x ${r[0x5f5] | (r[0x5f6] << 8)} y ${r[0x5f7] | (r[0x5f8] << 8)} type ${h(r[0x5fa])} entry ${h(entry, 5)} template ${h(tpl, 5)} gen ${h(r[0x34a + (r[0x7d] & 7)])}`;
  made.push({ f: run.frame, slot: a - 0x37b, v, by: `$${h(m.pc, 4)} (prg ${h(m.prgOffset(m.pc), 5)}) < ${ret.join(' < ')}`, input });
};
let i = 0;
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  const r = m.ram;
  for (; i < made.length; i++) {
    const e = made[i];
    const s = e.slot;
    const cam = r[0xc9] | (r[0xca] << 8);
    const x = r[0x3b7 + s] | (r[0x3d5 + s] << 8);
    const y = r[0x44d + s] | (r[0x46b + s] << 8);
    console.log(
      `f${e.f} slot ${String(s).padStart(2)} kind ${h(e.v)} type ${h(r[0x579 + s])} script ${h(r[0x53d + s])} x ${x} y ${y} cam ${cam} ${e.input} stage ${r[0x120]} by ${e.by}`,
    );
  }
}
