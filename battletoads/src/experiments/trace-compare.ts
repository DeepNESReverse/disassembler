/**
 * Instruction by instruction against FCEUX: the trace capture (`CAPTURE_TRACE=<from>:<to>`,
 * fceux/trace/movie_capture.trace.txt: `x <cycle> <pc>` per instruction, FCEUX's count taken in its
 * exec hook, after the instruction's base cycles and any DMC stall were added) beside the same
 * instructions here. Prints where the PCs part, and every instruction after which `here - FCEUX`
 * changes (the cycle where the two part, and what ran there).
 *   node --experimental-strip-types --no-warnings src/experiments/trace-compare.ts [dir fceux/trace]
 */
import { readFileSync } from 'node:fs';
import { OPCODES } from '@xromdev/cpu6502';
import { Run } from '../run.ts';

const dir = process.argv[2] ?? 'fceux/trace';
const theirs: { c: number; pc: number; f: number }[] = [];
const frames: number[] = [];
let pending: { c: number; pc: number }[] = [];
for (const line of readFileSync(`${dir}/movie_capture.trace.txt`, 'utf8').split('\n')) {
  if (line.startsWith('x ')) {
    const [, c, pc] = line.split(' ').map(Number);
    pending.push({ c, pc });
  } else if (line.startsWith('f ')) {
    const f = Number(line.slice(2));
    frames.push(f);
    for (const p of pending) theirs.push({ ...p, f });
    pending = [];
  }
}
const first = frames[0];
const run = new Run();
run.to(first - 2);
const all: { c: number; pc: number; line: number }[] = [];
run.m.hooks.exec = (pc) => {
  all.push({ c: run.m.cpu.cycles + OPCODES[run.m.peek(pc)].cycles, pc, line: run.m.nes.line });
};
run.to(frames[frames.length - 1] + 1);
// Where FCEUX's trace starts here: the instruction nearest its first cycle, moved to where the next
// 50 PCs agree (the offset is about -32 282, cycle-compare.ts).
const OFF = Number(process.env.OFF ?? -32282);
let start = all.findIndex((o) => o.c >= theirs[0].c + OFF - Number(process.env.WINDOW ?? 20));
const agree = (j: number) => theirs.slice(0, Number(process.env.AGREE ?? 50)).every((t, k) => all[j + k]?.pc === t.pc);
const from0 = start;
while (start < all.length && !agree(start)) start++;
if (start >= all.length) {
  console.log(`no agreement; here from FCEUX's first cycle + OFF:`);
  for (const o of all.slice(from0, from0 + 16)) console.log(`   ${o.c - OFF} $${o.pc.toString(16)} line ${o.line}`);
}
// ALIGN_NMI=1: start both at their first NMI entry instead (the NMI comes from the PPU's clock, so
// the two stand at the same cycle there whatever the CPU did before).
let skip = 0;
if (process.env.ALIGN_NMI) {
  const nmi = Number(process.env.ALIGN_NMI === '1' ? 0xff98 : process.env.ALIGN_NMI);
  skip = theirs.findIndex((t) => t.pc === nmi);
  start = all.findIndex((o) => o.pc === nmi && o.c >= theirs[skip].c + OFF - 400);
  theirs.splice(0, skip);
}
const ours = all.slice(start);
const h = (v: number) => '$' + v.toString(16);
let last = NaN;
let shown = 0;
for (let i = 0; i < Math.min(ours.length, theirs.length); i++) {
  const o = ours[i];
  const t = theirs[i];
  if (o.pc !== t.pc) {
    console.log(`#${i} (FCEUX frame ${t.f}, line ${o.line} here): PC here ${h(o.pc)} / FCEUX ${h(t.pc)}; before it:`);
    for (let j = Math.max(0, i - 6); j <= i; j++) console.log(`   ${h(ours[j].pc)} ${ours[j].c - theirs[j].c} / ${h(theirs[j].pc)}`);
    break;
  }
  const d = o.c - t.c;
  if (d !== last && shown++ < 40) console.log(`#${i} frame ${t.f} line ${o.line} ${h(o.pc)}: here - FCEUX ${d}${i ? ` (after ${h(ours[i - 1].pc)})` : ''}`);
  last = d;
}
console.log(`${ours.length} instructions here, ${theirs.length} in FCEUX's trace`);
