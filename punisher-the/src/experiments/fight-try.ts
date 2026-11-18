/**
 * The fist fight (the Punisher's type 5): from movie frame `at` (cached state), each pad pattern for
 * N frames; per pattern, slot 2's arrays that changed (its hit points among them) and whether the
 * fight is over (slot 2 empty, the Punisher's type back to a gun's).
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/fight-try.ts <at> [N]
 */
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const [at, n = 600] = process.argv.slice(2).map(Number);
const run = Run.at(at);
const m = run.m;
m.nes.beforeVblank = undefined;
const start = saveState(m);
const A = 1, B = 2, U = 16, D = 32, L = 64, R = 128;
const patterns: [string, (i: number) => number][] = [
  ['A every other', (i) => (i & 1 ? A : 0)],
  ['B every other', (i) => (i & 1 ? B : 0)],
  ['A,B by turns', (i) => (i % 4 === 0 ? A : i % 4 === 2 ? B : 0)],
  ['left + A', (i) => L | (i & 1 ? A : 0)],
  ['right + A', (i) => R | (i & 1 ? A : 0)],
  ['up + A', (i) => U | (i & 1 ? A : 0)],
  ['down + A', (i) => D | (i & 1 ? A : 0)],
  ['left + B', (i) => L | (i & 1 ? B : 0)],
  ['right + B', (i) => R | (i & 1 ? B : 0)],
  ['A held', () => A],
];
const arrays = [0x37b, 0x399, 0x3b7, 0x42f, 0x44d, 0x4e3, 0x501, 0x51f, 0x53d, 0x55b, 0x579, 0x597, 0x5b5, 0x5d3];
for (const [name, pad] of patterns) {
  loadState(m, start);
  const before = arrays.map((a) => m.ram[a + 2]);
  const min = [...before];
  for (let i = 0; i < n; i++) {
    m.frame(pad(i));
    arrays.forEach((a, k) => (min[k] = Math.min(min[k], m.ram[a + 2])));
  }
  const after = arrays.map((a) => m.ram[a + 2]);
  const ch = arrays.map((a, k) => (after[k] !== before[k] || min[k] !== before[k] ? `$${a.toString(16)}+2 ${before[k].toString(16)}→${after[k].toString(16)} (min ${min[k].toString(16)})` : '')).filter(Boolean);
  console.log(`${name}: punisher type ${m.ram[0x579].toString(16)}, ${ch.join('  ')}`);
}
