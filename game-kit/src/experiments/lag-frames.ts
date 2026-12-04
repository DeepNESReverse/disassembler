/**
 * The lag frames over a stretch of the run (a frame where the game's own frame isn't done when the
 * next NMI comes, so it reads no pad): FCEUX's (the capture's lag flag) beside this NES's (no `$4016`
 * read in the frame) — where the two part, does one of them lag where the other does not? A timing
 * that makes a frame lag where the console didn't moves every object a frame behind.
 *
 *   [DMA=513] [NMI_DELAY=3] node --experimental-strip-types --no-warnings libs/kit/src/experiments/lag-frames.ts <from> <to> [--nmi] [--idle <cpu hex>] [--capture file]
 *
 *   from, to   movie frames (the lists start 50 frames before `from`, as the original's)
 *   --nmi      per frame: the NMI handler's entries (the NMI vector) against its RTIs, and the
 *              cycles from the last NMI to the last RTI (Adventures of Tom Sawyer's)
 *   --idle     with --nmi, count the times the main loop's idle instruction at this CPU address runs
 *   DMA, NMI_DELAY  the machine's `dmaCycles` / `nmiDelay` changed, to see which timing makes a frame lag
 *   --capture  another capture than fceux/movie_capture.play.txt; without one, this NES's alone
 * Merged from jackie-chan-s-action-kung-fu (FCEUX against here; most games' copy) and
 * adventures-of-tom-sawyer (the NMI count; its `timing-try.ts` timings left out, game-specific).
 */
import { existsSync } from 'node:fs';
import { readCapture } from '../capture.ts';
import { inGame } from '../game.ts';
import { Run } from '../run.ts';
import { flag, need, opt, positional } from './args.ts';

const [fromS, toS] = positional();
need(fromS && toS, 'lag-frames.ts <from> <to> [--nmi] [--idle <cpu hex>] [--capture file]');
const from = Number(fromS);
const to = Number(toS);
const first = Math.max(1, from - 50);
const capture = inGame(opt('capture') ?? process.env.CAPTURE ?? 'fceux/movie_capture.play.txt');
const fceux = new Map<number, boolean>();
if (existsSync(capture)) {
  for (const c of readCapture(capture)) {
    if (c.frame > to) break;
    if (c.frame >= first) fceux.set(c.frame, c.lagged);
  }
} else console.log(`(no capture at ${capture}: this NES's lag frames alone)`);

const run = new Run();
const m = run.m;
const nmiDetail = flag('nmi');
const idle = opt('idle') ? parseInt(opt('idle')!, 16) : -1;
run.to(first - 1);
// After the cached state is loaded (a state carries the machine's timings).
if (process.env.DMA) m.dmaCycles = Number(process.env.DMA);
if (process.env.NMI_DELAY) m.nmiDelay = Number(process.env.NMI_DELAY);
const nmi = m.peek(0xfffa) | (m.peek(0xfffb) << 8);
let read = false;
let entered = 0;
let left = 0;
let at = 0;
let spent = 0;
let spinning = 0;
m.hooks.read = (a) => {
  if (a === 0x4016) read = true;
};
if (nmiDetail)
  m.hooks.exec = (pc) => {
    if (pc === nmi) {
      entered++;
      at = m.cpu.cycles;
    } else if (m.peek(pc) === 0x40) {
      left++;
      spent = m.cpu.cycles - at;
    } else if (pc === idle) spinning++;
  };
const theirs: number[] = [];
const ours: number[] = [];
const lines: string[] = [];
for (let f = first; f <= to; f++) {
  read = false;
  entered = left = spinning = 0;
  run.to(f);
  if (!read) ours.push(f);
  if (fceux.get(f)) theirs.push(f);
  if (nmiDetail && f >= from)
    lines.push(`${f}: nmi ${entered} rti ${left} spent ${spent}${idle >= 0 ? ` idle ${spinning}` : ''}${read ? '' : '  lag here'}${fceux.get(f) ? '  lag FCEUX' : ''}`);
}
if (nmiDetail) {
  console.log(`NMI handler $${nmi.toString(16).toUpperCase()}`);
  console.log(lines.join('\n'));
}
if (fceux.size) console.log(`FCEUX lagged: ${theirs.join(' ') || '-'}`);
console.log(`here lagged:  ${ours.join(' ') || '-'}`);
if (fceux.size) {
  const t = new Set(theirs);
  const o = new Set(ours);
  const parted = [...new Set([...theirs, ...ours])].filter((f) => t.has(f) !== o.has(f)).sort((a, b) => a - b);
  console.log(`parted: ${parted.join(' ') || 'none'} (${ours.length} here, ${theirs.length} FCEUX, frames ${first}-${to})`);
}
