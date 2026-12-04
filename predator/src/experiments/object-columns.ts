/**
 * The stage's objects are in its column records (STATUS §7): bytes 0-1 of a 32-px column's record
 * are one object, byte 0 `$D0 + kind` (or `$C0 + n`, another class), byte 1 `$F0 + row` (16-px
 * rows); `$FF $FF` or `$FE $FE` none. The builder copies them into the block cache (`$C86A`-`$C875`,
 * the column's left 16 px only) and `$E33E`-`$E3CF` spawns kind = byte 0 − `$D0` through `$E440`
 * into one of eight 12-byte slots at `$05E4` (x low & `$F0`, x high, y, kind `$05E7`, …).
 *
 * Here every spawn of the run (`$E45F` stores the kind) is looked up in the decoded columns of the
 * stage and section it happens on: same column (x / 32), same row (y / 16), same kind.
 *   node --experimental-strip-types --no-warnings src/experiments/object-columns.ts
 */
import { Run } from '../run.ts';
import { prg, walk } from '../level.ts';

const banked = (bank: number, a: number) => prg[bank * 0x4000 + (a - 0x8000)];
const stages = new Map(walk().stages.map((s) => [s.number, s]));
const run = new Run();
const m = run.m;
let spawns = 0, same = 0;
const kinds = new Map<number, number>();
const bad: string[] = [];
m.hooks.exec = (pc) => {
  if (pc !== 0xe45f) return;
  const y = m.cpu.y, r = m.ram, kind = m.cpu.a;
  const s = stages.get(r[0x0d]);
  if (!s) return;
  const x = r[0x5e4 + y] | (r[0x5e5 + y] << 8), oy = r[0x5e6 + y];
  const k = r[0x17];
  const rec = s.sections[k].columns + 16 * (x >> 5);
  const b0 = banked(s.bank, rec), b1 = banked(s.bank, rec + 1);
  spawns++;
  kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  if (b0 === 0xd0 + kind && (b1 - 0xf0) * 16 === oy) same++;
  else bad.push(`f${run.frame} stage ${s.number + 1}.${k + 1} x ${x} y ${oy} kind ${kind.toString(16)}: column has ${b0.toString(16)} ${b1.toString(16)}`);
};
run.to(48619);
console.log(`${spawns} spawns on the run, ${same} as the column records say; kinds ${[...kinds].sort((a, b) => a[0] - b[0]).map(([k, n]) => `${k.toString(16)}×${n}`).join(' ')}`);
for (const b of bad.slice(0, 20)) console.log('  ' + b);
