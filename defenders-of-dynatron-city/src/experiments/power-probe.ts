/**
 * The POWER cell $9C: FF on the whole run (a new game puts FF, $A6A5), and $D37E takes a power's cost
 * only when it is neither 0 nor FF. From frame 4700 (6TH AVE, Ms. Megawatt) with $9C put to $80,
 * each button held or tapped for 120 frames: does $9C go down, and with which?
 *   node --experimental-strip-types --no-warnings src/experiments/power-probe.ts
 */
import { A, B, D, L, R, SELECT, START, Trials, U } from './trials.ts';

const t = new Trials([4700, 12700, 24200]);
const r = t.r;
const FROM = Number(process.env.FROM ?? 4700);
const tries: [string, (f: number) => number][] = [
  ['nothing', () => 0],
  ['A held', () => A], ['B held', () => B], ['A tapped', (f) => (f % 8 < 2 ? A : 0)], ['B tapped', (f) => (f % 8 < 2 ? B : 0)],
  ['A+B held', () => A | B], ['Select tapped', (f) => (f % 16 < 2 ? SELECT : 0)], ['Up+B', () => U | B], ['Down+B', () => D | B], ['Up+A', () => U | A], ['Down+A', () => D | A],
  ['Right+B', () => R | B], ['Left+A', () => L | A], ['Start tapped', (f) => (f % 60 < 2 ? START : 0)],
];
for (const [name, pad] of tries) {
  let low = 255, last = 0;
  t.trial(null, FROM, 120, () => { low = Math.min(low, r[0x9c]); last = r[0x9c]; }, { pads: pad, poke: { 0x9c: 0x80 } });
  console.log(`${name.padEnd(14)} $9C lowest ${low.toString(16)}, last ${last.toString(16)}, hero $E7 ${r[0xe7]}`);
}
