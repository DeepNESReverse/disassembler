/**
 * Is a Genie code's compare its own bank's alone? For each code (address, compare), the 8 KB banks
 * whose byte at that window offset equals the compare, and of those the ones the run ever has at
 * that address (sampled at every instruction's fetch of the window, power-on to the end).
 *   node --experimental-strip-types --no-warnings src/experiments/compare-banks.ts <addr:compare> …
 */
import { prg } from '../level.ts';
import { Run } from '../run.ts';

const codes = process.argv.slice(2).map((s) => s.split(':').map((h) => parseInt(h, 16)));
const run = new Run();
const m = run.m;
const seen = new Map<number, Set<number>>(); // window $8000/$A000/$C000/$E000 -> banks there
const step = m.hooks.step;
let n = 0;
m.hooks.step = (pc, op) => {
  step?.(pc, op);
  if (++n % 64) return;
  for (const w of [0x8000, 0xa000, 0xc000, 0xe000]) {
    const b = m.nes.mapper.bankAt(w);
    if (!seen.has(w)) seen.set(w, new Set());
    seen.get(w)!.add(b);
  }
};
run.to(run.pads.length - 1);
for (const [a, c] of codes) {
  const w = a & 0xe000;
  const same = [];
  for (let b = 0; b < prg.length / 0x2000; b++) if (prg[b * 0x2000 + (a & 0x1fff)] === c) same.push(b);
  const there = same.filter((b) => seen.get(w)!.has(b));
  console.log(`$${a.toString(16)}:${c.toString(16)}  banks with it ${same.join(' ')}  of those ever at $${w.toString(16)}: ${there.join(' ')}`);
}
