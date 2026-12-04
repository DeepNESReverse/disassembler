/**
 * Where the CPU is as each FCEUX frame ends: the timing capture's `c` lines (FCEUX's cycle count and
 * registers at the end of its frame: `c <cycles> <pc> <a> <x> <y> <s> <p>`) beside this NES's at the
 * start of line 240, where FCEUX's frame ends here (sync.ts --at240). In step, `here - FCEUX` keeps
 * to its frame-grid offset and the PC is the same; a frame where the PC or the offset parts is where
 * the main loop got a different number of cycles (and, with `--cells`, its random numbers).
 *
 *   [K=-32284] [DRIFT=1] node --experimental-strip-types --no-warnings libs/kit/src/experiments/frame-ends.ts <from> <to> [--all] [--cells 43,44] [--capture fceux/timing/movie_capture.play.txt]
 *
 *   from, to   movie frames
 *   --all      every frame, not only those where the PC or the offset parts
 *   --cells    RAM cells to print beside (hex; Menace Beach's random numbers $43/$44)
 *   --capture  the timing capture (fceux/timing/movie_capture.play.txt: capture.sh with CAPTURE_TIMING=1)
 *   K          this NES's cycle count minus FCEUX's at the frame end (Menace Beach -32 284, Predator
 *              27 280); default: the median `here - FCEUX` of the stretch
 *   DRIFT=1    per frame only the distance of FCEUX's PC from its cycle here
 * From menace-beach (the copy most games have), the random cells made an argument.
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { capturePath, flag, hexList, need, opt, positional } from './args.ts';

const [fromS, toS] = positional();
need(fromS && toS, 'frame-ends.ts <from> <to> [--all] [--cells 43,44] [--capture fceux/timing/movie_capture.play.txt]');
const from = Number(fromS);
const to = Number(toS);
const all = flag('all');
const cells = hexList(opt('cells'));
const file = capturePath('fceux/timing/movie_capture.play.txt', 'timing capture (CAPTURE_TIMING=1 capture.sh)');
const theirs = new Map<number, number[]>();
let frame = 0;
for (const line of readFileSync(file, 'utf8').split('\n')) {
  if (line.startsWith('f ')) {
    frame = Number(line.split(' ')[1]);
    if (frame > to) break;
  } else if (frame >= from && line.startsWith('c ')) theirs.set(frame, line.slice(2).split(' ').map(Number));
}
if (!theirs.size) {
  console.error(`${file} has no c lines in frames ${from}-${to}: not a timing capture?`);
  process.exit(2);
}

const run = new Run();
const ours = new Map<number, number[]>();
// Every instruction boundary around the end of FCEUX's frame (lines 238-241 here): cycle and PC.
const bounds = new Map<number, [number, number][]>();
run.to(Math.max(0, from - 2));
run.m.hooks.exec = (pc) => {
  const l = run.m.nes.line;
  if (l < 238 || l > 241) return;
  const k = run.frame + (l >= 241 ? 0 : 1);
  if (!bounds.has(k)) bounds.set(k, []);
  bounds.get(k)!.push([run.m.cpu.cycles, pc]);
};
const ppu = run.m.ppu as unknown as { scanline(l: number): void };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 240) {
    const c = run.m.cpu;
    ours.set(run.frame + 1, [c.cycles, c.pc, c.a, ...cells.map((a) => run.m.ram[a])]);
  }
  scanline(line);
};
run.to(to);
// FCEUX's frame-end cycle + K is this NES's cycle at the same moment: K= as measured on the game
// (Menace Beach -32 284), else the median of `here - FCEUX` over the stretch (Predator 27 280).
const offs = [...theirs].filter(([f]) => ours.has(f)).map(([f, t]) => ours.get(f)![0] - t[0]).sort((a, b) => a - b);
const K = process.env.K !== undefined ? Number(process.env.K) : (offs[offs.length >> 1] ?? 0);
console.log(`K ${K}${process.env.K !== undefined ? '' : ' (the median offset; K= to set it)'}`);
const h = (v: number) => v.toString(16);
let lastOff = NaN;
let shown = 0;
for (let f = from; f <= to; f++) {
  const t = theirs.get(f);
  const o = ours.get(f);
  if (!t || !o) continue;
  const off = o[0] - t[0];
  // The instruction this NES starts at FCEUX's frame-end cycle (+ K): FCEUX's c line is taken between instructions.
  const b = (bounds.get(f) ?? []).filter(([c]) => c <= t[0] + K).pop();
  const samePc = b?.[1] === t[1];
  if (b) o[1] = b[1];
  // The boundary at FCEUX's PC nearest to FCEUX's cycle: its distance from it, the drift.
  const near = (bounds.get(f) ?? []).filter(([, pc]) => pc === t[1]).map(([c]) => c - (t[0] + K));
  const drift = near.length ? near.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)) : NaN;
  if (process.env.DRIFT) {
    console.log(`${f} drift ${drift}`);
    continue;
  }
  if (all || !samePc || Math.abs(off - lastOff) > 1) {
    shown++;
    const extra = cells.map((a, i) => ` $${h(a)} ${h(o[3 + i])}`).join('');
    console.log(`${f}: here - FCEUX ${off}  pc here $${h(o[1])} / FCEUX $${h(t[1])}  a ${h(o[2])}/${h(t[2])}${extra}`);
  }
  lastOff = off;
}
if (!process.env.DRIFT) console.log(`${shown} of ${to - from + 1} frames printed${all ? '' : ' (where the PC or the offset parts)'}`);
