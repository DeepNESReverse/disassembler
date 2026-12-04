/**
 * The I/O reads (`$2000-$401F`) of the run per frame, by the instruction that read and the value it
 * got — what the game waits on (`$2002` polls, the pad, `$4015`) where FCEUX and this NES part.
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/io-reads.ts <from> <to> [--only 2002,4016]
 *
 *   from, to   movie frames
 *   --only     just these registers (hex)
 * From ducktales-2 (the copy most games have, unchanged).
 */
import { Run } from '../run.ts';
import { hexList, need, opt, positional } from './args.ts';

const [fromS, toS] = positional();
need(fromS && toS, 'io-reads.ts <from> <to> [--only 2002,4016]');
const from = Number(fromS);
const to = Number(toS);
const only = new Set(hexList(opt('only')));
const run = new Run();
const m = run.m;
run.to(Math.max(0, from - 1));
let pc = 0;
m.hooks.exec = (p) => {
  pc = p;
};
const seen = new Map<string, number>();
m.hooks.read = (a, v) => {
  if (a >= 0x2000 && a < 0x4020 && (!only.size || only.has(a))) {
    const k = `$${pc.toString(16)} reads $${a.toString(16)} = ${v.toString(16).padStart(2, '0')}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
};
for (let f = from; f <= to; f++) {
  seen.clear();
  run.to(f);
  console.log(`frame ${f}: ${[...seen].map(([k, n]) => `${k} ×${n}`).join(', ')}`);
}
