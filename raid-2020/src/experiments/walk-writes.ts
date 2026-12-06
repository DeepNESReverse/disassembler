/**
 * Who writes these cells while the hero walks right (walkRun)? Each write between movie frames
 * <from> and <to>: frame, PC (bank), old → new.
 *   walk-writes.ts <from> <to> <cell hex> … [--fire] [--max 30]
 */
import { flag, opt, positional } from '../../libs/kit/src/experiments/args.ts';
import { walkRun } from './pad.ts';

const [fromA, toA, ...cellsA] = positional();
const cells = new Set(cellsA.map((c) => parseInt(c, 16)));
const max = Number(opt('max') ?? 30);
const run = walkRun(0x80, flag('fire'));
const m = run.m;
run.to(Number(fromA) - 1);
let n = 0;
let pc = 0;
m.hooks.exec = (p) => { pc = p; };
m.hooks.write = (a, v) => {
  if (!cells.has(a) || n >= max) return;
  n++;
  console.log(`${run.frame + 1}: $${pc.toString(16)} (PRG ${m.prgOffset(pc).toString(16)}) $${a.toString(16)} ${m.ram[a].toString(16)} -> ${v.toString(16)}`);
};
run.to(Number(toA));
