/**
 * Level 4's end: scene 4's records (end-all-records.ts 4; the 64-column map wraps, `$B3` = `$FF`,
 * columns & 63) hold kind `$22` at columns 15-18 (`22 00 85 19`, handler `$E833`): it keeps `$B1` = `$85`
 * (briefing 5) and `$B2` = `$19` and, once column 25's record is gone (`$0600+$19` = 0), ends the level
 * through `$E4D0` → `$E4B0` (`$0589` = `$05A9` = `$85`). Column 25 holds kind `$21` (`21 80 0D 0C`,
 * `$E7F6`): an object spawned into one of the 5 slots (`$0551,X` its type, `$05F6,X` its column). When a
 * slot is removed (`$EE3C` → `$EE4B`) its column's record is cleared (`$EE6C`) and `$E4D0` is called
 * with the column: column 25 = `$B2` → the level ends at once.
 * This logs, along visit.ts's walk of level 4, the slot that holds column 25's object (type, the slot's
 * cells), its removal and every `$E4D0` call.
 *   end-4-satellite.ts [to 4000] [--every 60]
 */
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';
import { intoLevel } from '../visit.ts';

const to = Number(positional()[0] ?? 4000);
const every = Number(opt('every') ?? 60);
const run = intoLevel(4);
const m = run.m;
const h = (v: number) => v.toString(16).padStart(2, '0');
const in0 = (pc: number, a: number) => pc === a && m.prgOffset(pc) === (a & 0x7fff);
const prevExec = m.hooks.exec!;
m.hooks.exec = (pc) => {
  prevExec(pc);
  const x = m.nes.cpu.x;
  if (in0(pc, 0xe4d0)) console.log(`${run.frame}: $E4D0 column ${m.nes.cpu.a} ($B2 ${h(m.ram[0xb2])})`);
  if (in0(pc, 0xebf4) && m.ram[0x551 + x] !== 0x3d) console.log(`${run.frame}: hit slot ${x} type $${h(m.ram[0x551 + x])} hp ${m.ram[0x560 + x]} damage ${m.ram[0x519]}`);
  if (in0(pc, 0xee4b)) console.log(`${run.frame}: slot ${x} removed (type $${h(m.ram[0x551 + x])}, column ${m.ram[0x5f6 + x]})`);
};
let last = '';
for (let f = 489; f <= to; f++) {
  run.to(f);
  const slots = [0, 1, 2, 3, 4].filter((x) => m.ram[0x551 + x] !== 0xff && m.ram[0x5f6 + x] === 0x19);
  const s = slots.map((x) => `slot ${x} type $${h(m.ram[0x551 + x])} ` + Array.from({ length: 20 }, (_, i) => h(m.ram[0x551 + 5 * i + x])).join(' ')).join(' | ');
  if (s && f % every === 0) console.log(`${f}: hero ${h(m.ram[0x5e0])},${h(m.ram[0x5e1])} sat ${slots.map((x) => `${h(m.ram[0x5ec + x])},${h(m.ram[0x5f1 + x])} hp ${m.ram[0x560 + x]}`).join(" ")} $0500=${h(m.ram[0x500])}`);
  last = s;
  if (f % (every * 10) === 0) console.log(`${f}: camera ${m.ram[0x3e2] * 256 + m.ram[0x3fc]} hero x ${h(m.ram[0xb5])} y ${h(m.ram[0xb6])} $0600+19=${h(m.ram[0x619])} $B2=${h(m.ram[0xb2])}`);
}
