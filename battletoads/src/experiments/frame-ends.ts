/**
 * Where the CPU is as each FCEUX frame ends: the timing capture's `c` lines (FCEUX's cycle count
 * and registers at the end of its frame) beside this NES's at the start of line 240, where
 * FCEUX's frame ends here (sync.ts --at240). In step, `here - FCEUX` keeps to its frame-grid
 * offset and the PC is the same; a frame where the PC or the offset parts is where the main loop
 * (the random numbers `$43/$44`) got a different number of cycles.
 *   node --experimental-strip-types --no-warnings src/experiments/frame-ends.ts <from> <to> [--all]
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';

const args = process.argv.slice(2);
const [from, to] = args.slice(0, 2).map(Number);
const all = args.includes('--all');
const theirs = new Map<number, number[]>();
let frame = 0;
for (const line of readFileSync(process.env.TIMING ?? 'fceux/timing/movie_capture.play.txt', 'utf8').split('\n')) {
  if (line.startsWith('f ')) {
    frame = Number(line.split(' ')[1]);
    if (frame > to) break;
  } else if (frame >= from && line.startsWith('c ')) theirs.set(frame, line.slice(2).split(' ').map(Number));
}

const run = new Run();
const ours = new Map<number, number[]>();
// Every instruction boundary around the end of FCEUX's frame (lines 238-241 here): cycle and PC.
const K = Number(process.env.K ?? -32284);
const bounds = new Map<number, [number, number, number, number][]>();
run.m.hooks.exec = (pc) => {
  const l = run.m.nes.line;
  if (l < 238 || l > 241) return;
  const k = run.frame + (l >= 241 ? 0 : 1);
  if (!bounds.has(k)) bounds.set(k, []);
  bounds.get(k)!.push([run.m.cpu.cycles, pc, run.m.ram[0x43], run.m.ram[0x44]]);
};
const ppu = run.m.ppu as unknown as { scanline(l: number): void };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 240) {
    const c = run.m.cpu;
    ours.set(run.frame + 1, [c.cycles, c.pc, c.a, c.x, c.y, c.s, c.p, run.m.ram[0x43], run.m.ram[0x44]]);
  }
  scanline(line);
};
run.to(to);
const h = (v: number) => v.toString(16);
let lastOff = NaN;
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
  if (all || !samePc || Math.abs(off - lastOff) > 1)
    console.log(`${f}: here - FCEUX ${off}  pc here $${h(o[1])} / FCEUX $${h(t[1])}  a ${h(o[2])}/${h(t[2])}  $43/$44 here ${h(o[7])} ${h(o[8])}`);
  lastOff = off;
}
