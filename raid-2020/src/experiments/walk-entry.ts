/**
 * How does the CPU get to <address> while the hero walks right (walkRun)? On its first execution
 * after movie frame <from>: the frame, and the last <n> jumps (JSR/JMP/RTS/branches taken) before it.
 *   walk-entry.ts <address hex> [from 490] [n 12] [--fire]
 */
import { flag, positional } from '../../libs/kit/src/experiments/args.ts';
import { walkRun } from './pad.ts';

const pos = positional();
const target = parseInt(pos[0], 16);
const [from, n] = [Number(pos[1] ?? 490), Number(pos[2] ?? 12)];
const run = walkRun(0x80, flag('fire'));
const m = run.m;
run.to(from - 1);
const jumps: string[] = [];
let last = -1;
let done = false;
m.hooks.exec = (pc) => {
  if (done) return;
  if (last >= 0 && (pc < last || pc > last + 3)) {
    jumps.push(`$${last.toString(16)}→$${pc.toString(16)}`);
    if (jumps.length > n) jumps.shift();
  }
  last = pc;
  if (pc === target) {
    done = true;
    console.log(`frame ${run.frame + 1}: $${pc.toString(16)} (PRG ${m.prgOffset(pc).toString(16)}) after ${jumps.join(' ')}`);
  }
};
for (let f = from; f < from + 20000 && !done; f += 50) run.to(f);
