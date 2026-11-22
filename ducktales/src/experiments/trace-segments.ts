/**
 * trace-compare.ts across the scheduler's idle loop: Chip 'n Dale's tasks yield to a loop at
 * `$FE90-$FEA5` that spins until the NMI, so where the NMI lands in it (a few cycles either way) is
 * no fault. Both traces are stepped together; where their PCs part inside that loop, each skips to
 * its next instruction past the loop and the comparison goes on. Prints every change of
 * `here - FCEUX` outside the loop (the instruction after which it changed) and real partings.
 *   START_PC=c000 node --experimental-strip-types --no-warnings src/experiments/trace-segments.ts [dir]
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
theirs.splice(0, theirs.findIndex((t) => t.pc === 0xc000));
const run = new Run();
run.to(frames[0] - 2);
const all: { c: number; pc: number; line: number; f: number }[] = [];
run.m.hooks.exec = (pc) => {
  all.push({ c: run.m.cpu.cycles + OPCODES[run.m.peek(pc)].cycles, pc, line: run.m.nes.line, f: run.frame });
};
run.to(frames[frames.length - 1] + 1);
const OFF = -32283;
let i = all.findIndex((o) => o.pc === 0xc000 && o.c >= theirs[0].c + OFF - 2000);
let j = 0;
const idle = (pc: number) => pc >= 0xfe90 && pc <= 0xfea5;
const h = (v: number) => '$' + v.toString(16);
let last = NaN;
while (i < all.length && j < theirs.length) {
  const o = all[i];
  const t = theirs[j];
  if (o.pc !== t.pc) {
    if (idle(o.pc) || idle(t.pc)) {
      while (i < all.length && idle(all[i].pc)) i++;
      while (j < theirs.length && idle(theirs[j].pc)) j++;
      if (all[i]?.pc !== theirs[j]?.pc) {
        console.log(`out of the idle loop apart: here ${h(all[i]?.pc)} line ${all[i]?.line} / FCEUX ${h(theirs[j]?.pc)} (frame ${theirs[j]?.f})`);
        break;
      }
      continue;
    }
    console.log(`parted: here ${h(o.pc)} line ${o.line} / FCEUX ${h(t.pc)} frame ${t.f}`);
    for (let k = -6; k <= 0; k++) console.log(`   ${h(all[i + k].pc)} / ${h(theirs[j + k].pc)} ${all[i + k].c - theirs[j + k].c}`);
    break;
  }
  const d = o.c - t.c;
  if (d !== last && !idle(o.pc)) {
    console.log(`frame ${t.f} line ${o.line} ${h(o.pc)}: here - FCEUX ${d} (after ${h(all[i - 1]?.pc)})`);
    last = d;
  }
  i++;
  j++;
}
