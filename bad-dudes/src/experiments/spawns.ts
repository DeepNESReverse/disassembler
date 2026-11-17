/**
 * Every object the spawner (`$867F`-`$8748`, PRG bank $10000 at $8000) makes over the run
 * (STATUS §8): the frame, the level ($02C0) and camera ($0203:$0202), the entry it copies (`$8610`:
 * 4 bytes from `($11)` + `$0218` to `$77-$7A`), the slot X (21 bytes a slot from `$0326`, `$8704`
 * writes the kind `$75` | $80 to `$0327,X`), and the slot's x (`$032A,X`) and y (`$0328,X`) a frame on.
 *   node --experimental-strip-types --no-warnings src/experiments/spawns.ts [from] [to] > runs/spawns.txt
 */
import { Run } from '../run.ts';

const [from = 280, to = 48400] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
let entry = '';
let caller = '';
/** The spawner's callers (`$867F`): the scripted entries (number `$7C`), the two endless streams (`$82`, `$83`). */
const CALLERS: Record<number, [string, number]> = { 0x83c6: ['script', 0x7c], 0x8503: ['stream1', 0x82], 0x8535: ['stream2', 0x83] };
const pending: { line: string; x: number; f: number }[] = [];
const inBank = (p: number) => m.prgOffset(p) === p - 0x8000 + 0x10000;
m.hooks.exec = (p) => {
  if (p === 0x867f && inBank(p)) {
    const s = m.cpu.s;
    const ret = ((m.ram[0x100 + ((s + 2) & 0xff)] << 8) | m.ram[0x100 + ((s + 1) & 0xff)]) - 2;
    const c = CALLERS[ret];
    caller = c ? `${c[0]} #${m.ram[c[1]]}` : `from $${h(ret, 4)}`;
  } else if (p === 0x8610 && inBank(p)) {
    const at = w(0x11) + m.ram[0x218];
    entry = `entry $${h(at, 4)} (prg ${h(m.prgOffset(at), 5)})`;
  } else if (p === 0x8704 && inBank(p)) {
    const x = m.cpu.x;
    const bytes = [0x77, 0x78, 0x79, 0x7a].map((a) => h(m.ram[a])).join(' ');
    pending.push({
      f: run.frame,
      x,
      line: `${run.frame} lvl ${m.ram[0x2c0]} $02C1=${h(m.ram[0x2c1])} cam ${w(0x202)} hero ${w(0x2a6)} ${caller} [${bytes}] slot ${x / 21} kind ${h(m.cpu.a & 0x7f)}`,
    });
  }
};
run.to(from);
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  while (pending.length && pending[0].f < f) {
    const p = pending.shift()!;
    console.log(`${p.line} x ${w(0x032a + p.x)} y ${w(0x0328 + p.x)}`);
  }
}
