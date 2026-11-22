/**
 * The lag frames (no pad read) of FCEUX's capture beside this NES's, over a stretch of the run:
 * where the two part, does one of them lag where the other does not?
 *   node --experimental-strip-types --no-warnings src/experiments/lag-frames.ts <from> <to>
 */
import { readCapture } from '../capture.ts';
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const fceux = new Map<number, boolean>();
for (const c of readCapture()) if (c.frame >= from - 50 && c.frame <= to) fceux.set(c.frame, c.lagged);

const run = new Run();
let read = false;
const prev = run.m.hooks.read;
run.m.hooks.read = (a, v) => {
  if (a === 0x4016) read = true;
  prev?.(a, v);
};
run.to(from - 51);
const theirs: number[] = [];
const ours: number[] = [];
for (let f = from - 50; f <= to; f++) {
  read = false;
  run.to(f);
  if (!read) ours.push(f);
  if (fceux.get(f)) theirs.push(f);
}
console.log(`FCEUX lagged: ${theirs.join(' ') || '-'}`);
console.log(`here lagged:  ${ours.join(' ') || '-'}`);
