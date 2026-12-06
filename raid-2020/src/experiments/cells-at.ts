/**
 * Which cells hold given values on given frames while the hero walks right (walkRun)? E.g. lives:
 *   cells-at.ts 600=2 1300=1 1950=0 [--fire]
 */
import { flag, positional } from '../../libs/kit/src/experiments/args.ts';
import { walkRun } from './pad.ts';

const want = positional().map((s) => s.split('=').map(Number)).sort((a, b) => a[0] - b[0]);
const run = walkRun(0x80, flag('fire'));
let ok = new Set(Array.from({ length: 0x800 }, (_, i) => i));
for (const [f, v] of want) {
  run.to(f);
  ok = new Set([...ok].filter((c) => run.m.ram[c] === v));
}
console.log([...ok].map((c) => `$${c.toString(16).padStart(4, '0')}`).join(' ') || 'none');
