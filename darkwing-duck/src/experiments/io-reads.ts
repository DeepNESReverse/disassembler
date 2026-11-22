/**
 * The I/O reads ($2000-$401F) of the run per frame, by the instruction that read and the value it
 * got, to find what the game waits on where FCEUX and this NES part.
 *   node --experimental-strip-types --no-warnings src/experiments/io-reads.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  pc = p;
  exec?.(p);
};
const seen = new Map<string, number>();
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  if (a >= 0x2000 && a < 0x4020) {
    const k = `$${pc.toString(16)} reads $${a.toString(16)} = ${v.toString(16).padStart(2, '0')}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
};
run.to(from - 1);
for (let f = from; f <= to; f++) {
  seen.clear();
  run.to(f);
  console.log(`frame ${f}: ${[...seen].map(([k, n]) => `${k} ×${n}`).join(', ')}`);
}
