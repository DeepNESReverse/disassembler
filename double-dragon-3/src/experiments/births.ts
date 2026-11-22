/**
 * Every object born in the run: a slot's flags (`$3C + slot`) getting bit 7, with the slot's kind
 * (`$74 + slot`) a frame later, the area `$F3`, the script's step `$F5` and command `$F6`, and the
 * instruction that set the flag — to tie each kind to the script record that sent it (STATUS §7).
 * Ten slots (`$C1 − $B7`: the x arrays, the drawer `$DE68`).
 *   node --experimental-strip-types --no-warnings src/experiments/births.ts [from] [to] → runs/births.txt
 */
import { writeFileSync } from 'node:fs';
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 700);
const to = Number(process.argv[3] ?? 36285);
const run = new Run();
run.to(from);
const m = run.m;
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const pending: { slot: number; pc: number; frame: number }[] = [];
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x3c && a < 0x46 && v & 0x80 && !(m.ram[a] & 0x80)) pending.push({ slot: a - 0x3c, pc, frame: run.frame + 1 });
};
const lines: string[] = [];
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  for (const b of pending.splice(0)) {
    const r = m.ram;
    lines.push(
      `${b.frame} slot ${b.slot} kind ${h(r[0x74 + b.slot])} area ${r[0xf3]} step ${r[0xf5]} cmd ${h(r[0xf6])} pc ${h(b.pc, 4)} x ${r[0xb7 + b.slot] | (r[0xc1 + b.slot] << 8)} depth ${r[0xcb + b.slot] | (r[0xd5 + b.slot] << 8)} energy ${r[0x45d + b.slot]} player ${r[0x74]}`,
    );
  }
}
writeFileSync('runs/births.txt', lines.join('\n') + '\n');
console.log(`${lines.length} births`);
