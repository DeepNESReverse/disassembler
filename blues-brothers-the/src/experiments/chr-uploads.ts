/**
 * Which CHR RAM tiles does the game upload between two movie frames, and from where in the PRG?
 * Every `$2007` write below `$2000` (taint.ts), grouped into runs: a run of CHR addresses whose
 * values come from consecutive PRG bytes. Prints CHR range ← PRG range (and how many bytes were
 * computed — `*` — or of unknown origin). `--frames` prints the frames the writes fall on.
 *   node --experimental-strip-types --no-warnings src/experiments/chr-uploads.ts <from> <to> [--frames]
 * Blues Brothers: chapter 1 loads at 71-127, chapter 2 at 1715-1730 (STATUS §4).
 */
import { Run } from '../../libs/kit/src/run.ts';
import { Taint, originOffset, isDerived } from '../../libs/kit/src/taint.ts';

const from = Number(process.argv[2]);
const to = Number(process.argv[3]);
const run = new Run();
run.to(from);
const t = new Taint(run.m);
t.filter = (a) => a < 0x2000;
run.to(to);
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
type R = { chr0: number; chr1: number; prg0: number; prg1: number; derived: number; unknown: number; pc: number; frames: Set<number> };
const runs: R[] = [];
let cur: R | null = null;
for (const w of t.vramWrites) {
  const off = w.origin === 0 ? -1 : originOffset(w.origin);
  if (cur && w.address === cur.chr1 + 1 && (off < 0 || cur.prg1 < 0 || off === cur.prg1 + 1) && w.pc === cur.pc) {
    cur.chr1 = w.address;
    if (off >= 0) cur.prg1 = off;
    if (cur.prg0 < 0) cur.prg0 = off;
  } else {
    cur = { chr0: w.address, chr1: w.address, prg0: off, prg1: off, derived: 0, unknown: 0, pc: w.pc, frames: new Set() };
    runs.push(cur);
  }
  if (w.origin === 0) cur.unknown++;
  else if (isDerived(w.origin)) cur.derived++;
  cur.frames.add(w.frame);
}
console.log(`${t.vramWrites.length} CHR writes, movie frames ${from}-${to}, ${runs.length} runs`);
for (const r of runs)
  console.log(
    `CHR ${h(r.chr0)}-${h(r.chr1)} (${r.chr1 - r.chr0 + 1}) ← PRG ${r.prg0 < 0 ? '?' : `${h(r.prg0, 5)}-${h(r.prg1, 5)}`} by $${h(r.pc)}` +
      `${r.derived ? ` *${r.derived}` : ''}${r.unknown ? ` ?${r.unknown}` : ''}${process.argv.includes('--frames') ? ` frames ${[...r.frames].join(',')}` : ''}`,
  );
