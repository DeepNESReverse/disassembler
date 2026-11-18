/**
 * Which phase of FCEUX's DMC timer (`FceuxDmc`: the bit timer `acc` and the bit counter) puts this
 * NES's DMC stalls where FCEUX had them? From a save state at movie frame <at> (before the game's
 * first sample), each phase is tried over the next frames and scored by how many of the mapper /
 * `$2000/1/5/6` writes land off FCEUX's cycle (fceux/timing/, as cycle-compare.ts compares them).
 *   node --experimental-strip-types --no-warnings src/experiments/dmc-phase.ts [at 268] [frames 30] [step 1]
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { loadState, saveState } from '../machine.ts';
import { readCapture } from '../capture.ts';

const [at = 268, n = 30, stepBy = 1] = process.argv.slice(2).map(Number);
const to = at + n;
const theirs = new Map<number, number[]>();
let frame = 0;
for (const line of readFileSync('fceux/timing/movie_capture.play.txt', 'utf8').split('\n')) {
  if (line.startsWith('f ')) {
    frame = Number(line.split(' ')[1]);
    if (frame > to + 1) break;
  } else if (frame > at && line.startsWith('t ')) theirs.set(frame, line.slice(2).split(' ').map(Number));
}

const run = new Run();
run.to(at);
const state = saveState(run.m);
const dmc0 = { ...run.m.dmc };
const startFrame = run.frame;
let ours = new Map<number, number[]>();
let pending: number[] | null = null;
run.m.hooks.write = (a) => {
  if (a < 0x8000 && ![0x2000, 0x2001, 0x2005, 0x2006].includes(a)) return;
  const k = run.frame + (run.m.nes.line === 240 ? 2 : 1);
  if (!ours.has(k)) ours.set(k, []);
  pending = ours.get(k)!;
  pending.push(NaN);
};
run.m.hooks.step = () => {
  if (!pending) return;
  pending[pending.length - 1] = run.m.cpu.cycles;
  pending = null;
};

function score(): { off: number; frames: number } {
  let off = 0;
  let frames = 0;
  for (let f = at + 2; f <= to; f++) {
    const t = theirs.get(f);
    const o = ours.get(f);
    if (!t || !o) continue;
    frames++;
    for (let i = 0; i < Math.min(t.length, o.length); i++) if (o[i] - t[i] !== -32281) off++;
    off += Math.abs(t.length - o.length) * 10;
  }
  return { off, frames };
}

// The random cells `$43/$44` as FCEUX ended each frame (line 240 here, sync.ts --at240).
const rng = new Map<number, number>();
if (process.env.BY === 'rng') for (const c of readCapture()) if (c.frame > at && c.frame <= to + 2) rng.set(c.frame, c.ram[0x43] | (c.ram[0x44] << 8));
let ram240 = -1;
const ppu = run.m.ppu as unknown as { scanline(l: number): void };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 240) ram240 = run.m.ram[0x43] | (run.m.ram[0x44] << 8);
  scanline(line);
};
/** The last frame before `$43/$44` part from FCEUX's for 6 frames in a row (a step off at the line-240 snapshot comes and goes). */
function lastInStep(): number {
  let bad = 0;
  for (let f = at + 1; f <= to; f++) {
    run.to(f);
    // run.to(f) passes the line 240 that ends FCEUX's frame f (sync.ts --at240).
    if (ram240 !== rng.get(f)) bad++;
    else bad = 0;
    if (bad >= 6) return f - 6;
  }
  return to;
}

const results: { bit: number; acc: number; off: number }[] = [];
for (let bit = 0; bit < 8; bit++) {
  for (let acc = 1; acc <= 428; acc += stepBy) {
    loadState(run.m, state);
    Object.assign(run.m.dmc, dmc0, { bit, acc });
    run.frame = startFrame;
    ours = new Map();
    let off: number;
    if (process.env.BY === 'rng') off = -lastInStep();
    else {
      run.to(to);
      off = score().off;
    }
    results.push({ bit, acc, off });
  }
  results.sort((a, b) => a.off - b.off);
  console.log(`after bit ${bit}: best ${results.slice(0, 5).map((r) => `bit ${r.bit} acc ${r.acc}: ${r.off}`).join(', ')}`);
}
console.log(`now (bit ${dmc0.bit} acc ${dmc0.acc})`);
