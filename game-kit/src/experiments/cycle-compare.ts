/**
 * Cycle by cycle against FCEUX: are the two NESes in step to the cycle, and where do they first
 * part? The timing capture (`CAPTURE_TIMING=1` to the game skill's capture.sh → fceux/timing/) stamps
 * every mapper and `$2000/1/5/6` write with FCEUX's CPU cycle count (`m` and `t` lines). The same
 * writes here, in the same order, stamped where the writing instruction ends as FCEUX stamps them,
 * give `here - FCEUX` per write (constant while the two are in step); per frame its least and most,
 * and where the two first write differently.
 *
 *   [IRQ_DOT=266] [NMI_DELAY=3] [DMA=513] node --experimental-strip-types --no-warnings libs/kit/src/experiments/cycle-compare.ts <from> <to> [--all] [--capture fceux/timing/movie_capture.play.txt]
 *
 *   from, to   movie frames
 *   --all      every frame (and each write's offset where a frame's spread is over 2 cycles)
 *   IRQ_DOT, NMI_DELAY, DMA  one of the machine's timings changed, to measure what it does
 *              (machine.ts `irqDot`, `nmiDelay`, `dmaCycles`)
 * From front-line (the newest copy; the others lack the timing overrides).
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { capturePath, flag, need, positional } from './args.ts';

const [fromS, toS] = positional();
need(fromS && toS, 'cycle-compare.ts <from> <to> [--all] [--capture fceux/timing/movie_capture.play.txt]');
const from = Number(fromS);
const to = Number(toS);
const all = flag('all');
const file = capturePath('fceux/timing/movie_capture.play.txt', 'timing capture (CAPTURE_TIMING=1 capture.sh)');
const theirs = new Map<number, { w: string[]; t: number[] }>();
let frame = 0;
let w: string[] = [];
for (const line of readFileSync(file, 'utf8').split('\n')) {
  if (line.startsWith('f ')) {
    frame = Number(line.split(' ')[1]);
    if (frame > to) break;
    w = []; // a frame without an m line wrote nothing
  } else if (frame >= from && line.startsWith('m ')) {
    const body = line.slice(2);
    w = [];
    for (let i = 0; i + 6 <= body.length; i += 6) w.push(`${body.slice(i, i + 4).replace(/^0+/, '')}=${parseInt(body.slice(i + 4, i + 6), 16).toString(16)}`);
  } else if (frame >= from && line.startsWith('t ')) theirs.set(frame, { w, t: line.slice(2).split(' ').map(Number) });
}
if (!theirs.size) {
  console.error(`${file} has no t lines in frames ${from}-${to}: not a timing capture?`);
  process.exit(2);
}

const run = new Run();
run.to(Math.max(1, from - 2));
// After the cached state is loaded (a state carries the machine's timings).
if (process.env.IRQ_DOT) run.m.irqDot = Number(process.env.IRQ_DOT);
if (process.env.NMI_DELAY) run.m.nmiDelay = Number(process.env.NMI_DELAY);
if (process.env.DMA) run.m.dmaCycles = Number(process.env.DMA);
const ours = new Map<number, { w: string[]; t: number[]; line: number[] }>();
let pending: { t: number[] } | null = null;
run.m.hooks.write = (a, v) => {
  if (a < 0x8000 && ![0x2000, 0x2001, 0x2005, 0x2006].includes(a)) return;
  const line = run.m.nes.line;
  const k = run.frame + (line === 240 ? 2 : 1); // FCEUX's frame k runs from line 240 to 239 here
  if (!ours.has(k)) ours.set(k, { w: [], t: [], line: [] });
  const o = ours.get(k)!;
  o.w.push(`${a.toString(16)}=${v.toString(16)}`);
  o.t.push(NaN); // the instruction's end, as FCEUX stamps it: filled in after the step
  o.line.push(line);
  pending = o;
};
run.m.hooks.step = () => {
  if (!pending) return;
  pending.t[pending.t.length - 1] = run.m.cpu.cycles;
  pending = null;
};
run.to(to + 1);
let printed = 0;
for (let f = from; f <= to; f++) {
  const t = theirs.get(f);
  const o = ours.get(f);
  if (!t || !o) {
    if (t?.w.length || o) console.log(`${f}: ${t ? '' : 'no FCEUX writes '}${o ? '' : 'no writes here'}`);
    continue;
  }
  let same = 0;
  while (same < t.w.length && same < o.w.length && t.w[same] === o.w[same]) same++;
  const d = Array.from({ length: same }, (_, i) => o.t[i] - t.t[i]);
  const lo = Math.min(...d);
  const hi = Math.max(...d);
  const parted = same < Math.max(t.w.length, o.w.length);
  if (all || parted || hi - lo > 2) {
    printed++;
    console.log(`${f}: ${same}/${t.w.length} the same, here - FCEUX ${lo.toFixed(1)} … ${hi.toFixed(1)}${parted ? `  parts at #${same}: here ${o.w[same] === undefined ? 'nothing' : `${o.w[same]}@${o.line[same]}`} / FCEUX ${t.w[same] ?? 'nothing'}` : ''}`);
  }
  if (all && hi - lo > 2) console.log('   ' + d.map((x, i) => `${o.w[i]}@${o.line[i]}:${x.toFixed(1)}`).join(' '));
}
console.log(`${printed} of ${to - from + 1} frames printed${all ? '' : ' (where the writes part or spread over 2 cycles)'}`);
