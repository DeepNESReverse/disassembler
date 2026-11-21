// §40: what ends the title when it is left alone — the code run on a steady title frame vs the frames where it
// starts to go (the fade, then THE STORY): the program counters new in those, in runs, each with the code round
// its first one, and what the steady frame's loop reads (RAM it compares).
//   node --experimental-strip-types --no-warnings src/experiments/title-exit.ts [steady] [exitFrom] [exitTo]
import { disassemble } from '@xromdev/cpu6502';
import { Run } from '../run.ts';

const [steady, from, to] = (process.argv.slice(2).length ? process.argv.slice(2) : ['6800', '6890', '6925']).map(Number);
const run = new Run(), m = run.m;
for (let f = 1012; f < Math.max(to + 10, run.pads.length); f++) run.pads[f] = 0;
let rec: Set<number> | null = null;
const reads = new Map<number, number>();
let pc0 = 0, inNmi = false;
m.hooks.exec = (pc) => { pc0 = pc; if (pc === 0xc0c0) inNmi = true; if (rec) rec.add(pc); };
m.hooks.read = (a) => { if (rec && a < 0x800 && pc0 >= 0x8000 && !inNmi) reads.set(a, (reads.get(a) ?? 0) + 1); };
const step = (op: number) => { if (op === 0x40) inNmi = false; };
void step;
run.to(steady - 1);
rec = new Set(); run.to(steady); const base = rec;
const steadyReads = [...reads].sort((x, y) => y[1] - x[1]).slice(0, 24).map(([a, n]) => `$${a.toString(16)}x${n}`);
console.log('steady frame reads (main code):', steadyReads.join(' '));
rec = new Set(); run.to(from - 1); rec = null;
for (let f = from; f <= to; f++) {
  rec = new Set(); run.to(f);
  const fresh = [...rec].filter((p) => !base.has(p)).sort((x, y) => x - y);
  if (!fresh.length) continue;
  const runs: [number, number][] = [];
  for (const p of fresh) { const l = runs[runs.length - 1]; if (l && p - l[1] <= 4) l[1] = p; else runs.push([p, p]); }
  console.log(`frame ${f}: ${fresh.length} new pcs: ${runs.slice(0, 12).map(([a, b]) => `${a.toString(16)}-${b.toString(16)}`).join(' ')}`);
  if (f === from || runs.length) {
    const a = runs[0][0], bytes = new Uint8Array(0x40);
    for (let i = 0; i < 0x40; i++) bytes[i] = m.peek(a - 0x20 + i);
    console.log(disassemble(bytes, a - 0x20).join('\n'));
    break;
  }
}
