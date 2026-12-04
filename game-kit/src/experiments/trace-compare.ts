/**
 * Instruction by instruction against FCEUX: where do the two CPUs part? The trace capture
 * (`CAPTURE_TRACE=<from>:<to>` to the game skill's capture.sh → fceux/trace/movie_capture.trace.txt:
 * `x <cycle> <pc>` per instruction, FCEUX's count taken in its exec hook after the instruction's
 * base cycles and any DMC stall were added, and `f <frame>` at each frame's end) beside the same
 * instructions here. Prints where the PCs part, and every instruction after which `here - FCEUX`
 * changes (the cycle where the two part, and what ran there).
 *
 *   [OFF=-32282] [AGREE=50] [START_PC=c000] node --experimental-strip-types --no-warnings libs/kit/src/experiments/trace-compare.ts [dir, fceux/trace]
 *
 *   dir       the folder holding movie_capture.trace.txt (fceux/trace)
 *   OFF       FCEUX's cycle count minus this NES's at the same instruction (≈ -32 282 on the
 *             games measured; cycle-compare.ts gives it): where to look for FCEUX's first instruction
 *   AGREE     how many PCs in a row must agree to call it the start (50)
 *   START_PC  start both at this instruction (the NMI, hex): the idle loop before it is cycle-free
 * From menace-beach (the copy most games have), with ducktales-2's START_PC.
 */
import { readFileSync } from 'node:fs';
import { OPCODES } from '@xromdev/cpu6502';
import { Run } from '../run.ts';
import { capturePath, positional } from './args.ts';

const dir = positional()[0] ?? 'fceux/trace';
const file = capturePath(`${dir}/movie_capture.trace.txt`, 'trace capture (CAPTURE_TRACE=<from>:<to> capture.sh)');
const theirs: { c: number; pc: number; f: number }[] = [];
const frames: number[] = [];
let pending: { c: number; pc: number }[] = [];
for (const line of readFileSync(file, 'utf8').split('\n')) {
  if (line.startsWith('x ')) {
    const [, c, pc] = line.split(' ').map(Number);
    pending.push({ c, pc });
  } else if (line.startsWith('f ')) {
    const f = Number(line.slice(2).split(' ')[0]);
    frames.push(f);
    for (const p of pending) theirs.push({ ...p, f });
    pending = [];
  }
}
if (!theirs.length) {
  console.error(`${file} has no instructions (x lines)`);
  process.exit(2);
}
const START = process.env.START_PC ? parseInt(process.env.START_PC, 16) : -1;
if (START >= 0) theirs.splice(0, theirs.findIndex((t) => t.pc === START));
const first = frames[0];
const run = new Run();
run.to(Math.max(0, first - 2));
const all: { c: number; pc: number; line: number }[] = [];
run.m.hooks.exec = (pc) => {
  all.push({ c: run.m.cpu.cycles + OPCODES[run.m.peek(pc)].cycles, pc, line: run.m.nes.line });
};
run.to(frames[frames.length - 1] + 1);
// Where FCEUX's trace starts here: the instruction nearest its first cycle, moved to where the next
// AGREE PCs agree.
const OFF = Number(process.env.OFF ?? -32282);
let start = all.findIndex((o) => o.c >= theirs[0].c + OFF - (START >= 0 ? 2000 : 20) && (START < 0 || o.pc === START));
const agree = (j: number) => theirs.slice(0, Number(process.env.AGREE ?? 50)).every((t, k) => all[j + k]?.pc === t.pc);
const from0 = start;
while (start >= 0 && start < all.length && !agree(start)) start++;
if (start < 0 || start >= all.length) {
  console.log(`no agreement; here from FCEUX's first cycle + OFF:`);
  for (const o of all.slice(Math.max(0, from0), Math.max(0, from0) + 16)) console.log(`   ${o.c - OFF} $${o.pc.toString(16)} line ${o.line}`);
  process.exit(1);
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
