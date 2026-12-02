/**
 * Our own run through the levels (no TAS of the NES game exists, STATUS §1), found on this NES with
 * the game as the physics:
 *
 *   node … src/route.ts [levels]  → fceux/route.fm2 (and runs/route.log)
 *
 * - The goal is the game's own exit test ($809B): the robot's column `$3D` ≥ $FD on row `$3C` = $0E,
 *   which sets `$75` = $FF; the main loop then flies on to the next map ($94D5 → $8599).
 * - The map is the cartridge's (level.ts). A distance field from the exit over the cells a 2×2 body
 *   fits (`$3D,$3C` is the body's top-left cell), eight ways, steers the robot frame by frame
 *   (`steer`). Where it stops getting nearer for 48 frames, the search goes back to where it was
 *   nearest and tries every pair of held pads (`ACTIONS`, 16-64 frames each) and takes the pair that
 *   ends nearest the exit with the most energy; where every pair dies, it goes back further.
 * - The pads are chosen where the run reads them: in `Run`'s line-240 hook, as the movie's next row
 *   (run.ts), so the movie written plays back the same frames on this NES and in FCEUX.
 */
import { mkdirSync } from 'node:fs';
import { Run, hold } from './run.ts';
import { BUTTON as K, saveState, loadState, type State } from './machine.ts';
import { COLUMNS, ROWS, mapCells } from './level.ts';
import { writeFm2 } from './fm2.ts';

/** Frames of steering tried with the shield held and without before one is kept. */
const CHUNK = 24;

/** Per piece: the steering (-1), the steering with the shield (-2), or a way held. */
const STEER_WAYS = [-1, -2, K.right, K.left, K.up | K.right, K.up | K.left, K.down | K.right, K.down | K.left, 0];

const ACTIONS = [K.right, K.up | K.right, K.down | K.right, K.up, K.down, K.left, K.up | K.left, K.down | K.left, 0, K.right | K.B, K.up | K.right | K.B, K.B];

/** Steps from each cell to the exit for a 2×2 body, eight ways (diagonals need both sides free). */
export function distanceField(map: number): Int32Array {
  const cells = mapCells(map);
  const free = (c: number, r: number) =>
    c >= 0 && r >= 0 && c + 1 < COLUMNS && r + 1 < ROWS &&
    !cells[r * COLUMNS + c] && !cells[r * COLUMNS + c + 1] && !cells[(r + 1) * COLUMNS + c] && !cells[(r + 1) * COLUMNS + c + 1];
  const d = new Int32Array(COLUMNS * ROWS).fill(-1);
  const q: number[] = [];
  for (let c = 0xfd; c < COLUMNS - 1; c++) if (free(c, 0x0e)) { d[0x0e * COLUMNS + c] = 0; q.push(0x0e * COLUMNS + c); }
  for (let i = 0; i < q.length; i++) {
    const c = q[i] % COLUMNS, r = Math.floor(q[i] / COLUMNS);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nc = c + dc, nr = r + dr;
      if (!free(nc, nr) || d[nr * COLUMNS + nc] >= 0) continue;
      if (dc && dr && (!free(c + dc, r) || !free(c, r + dr))) continue;
      d[nr * COLUMNS + nc] = d[q[i]] + 1;
      q.push(nr * COLUMNS + nc);
    }
  }
  return d;
}

/**
 * The pad for one frame: fly (or walk) towards the cell four steps down the field from where the
 * robot is. Down: nothing held, it falls (the jet does not fly down, and a robot holding a way it
 * cannot go hangs in the air). Up: the robot holds down until it is the jet, the jet flies up and
 * aside. Level: the robot walks; the jet flies, rising now and then to stay in the air. A held:
 * the gun fires while it is held (a tap does not; the gates of tiles $30-$37 go after ~130 frames). B on every other frame.
 */
export function steer(m: Run['m'], D: (c: number, r: number) => number, f: number): number {
  const x = m.ram[0x3d], y = m.ram[0x3c];
  let cx = x, cy = y;
  if (D(cx, cy) < 0)
    for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 2], [1, 1], [-1, 1]])
      if (D(x + a, y + b) >= 0) { cx = x + a; cy = y + b; break; }
  for (let k = 0; k < 4; k++) {
    let bx = cx, by = cy, bv = D(cx, cy);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const v = D(cx + a, cy + b);
      if (v >= 0 && v < bv) { bv = v; bx = cx + a; by = cy + b; }
    }
    cx = bx; cy = by;
  }
  const dx = Math.sign(((cx - x + 128) & 255) - 128), dy = Math.sign(cy - y);
  const side = dx || (D(x + 2, y + dy) >= 0 ? 1 : -1);
  let p: number;
  if (dy > 0) p = 0; // down: let go and fall (the jet does not fly down; a held robot hangs)
  else if (m.ram[0x3e] === 6) p = dy < 0 ? K.down : side > 0 ? K.right : K.left;
  else p = (side > 0 ? K.right : K.left) | (dy < 0 ? K.up : (f >> 5) & 1 ? K.up : 0);
  return p | K.A;
}

/** What picks the next pad, called where the run reads it (line 240). */
type Pick = () => number;

/** The run with its pads chosen as it goes; `save`/`load` include the movie frame and its pads. */
export class Driver {
  pick: Pick = () => 0;
  readonly run: Run;
  constructor(run: Run) {
    this.run = run;
    const m = run.m;
    run.pads.length = run.frame + 2;
    m.atFrameStart = () => {
      hold(m, run.frame);
      const p = this.pick();
      run.pads[run.frame + 1] = p;
      m.nes.buttons = p;
    };
    m.nes.beforeVblank = () => {
      run.frame++;
      m.nes.buttons = run.pads[run.frame] ?? 0;
    };
  }
  step(pick: Pick) {
    this.pick = pick;
    this.run.to(this.run.frame + 1);
  }
  save() {
    return { state: saveState(this.run.m, true), frame: this.run.frame, pads: this.run.pads.slice() };
  }
  load(s: ReturnType<Driver['save']>) {
    loadState(this.run.m, s.state);
    this.run.frame = s.frame;
    this.run.pads.length = 0;
    this.run.pads.push(...s.pads);
  }
}

/** From the run's state now (the level under control), on until its exit; false if it found none. */
export function searchLevel(d: Driver, maxFrames = 20000): boolean {
  const m = d.run.m;
  const dist = distanceField(m.ram[0x72]);
  const D = (c: number, r: number) => (r < 0 || r >= ROWS ? -1 : dist[r * COLUMNS + (c & 255)]);
  const at = () => {
    let best = D(m.ram[0x3d], m.ram[0x3c]);
    if (best >= 0) return best;
    best = 9999;
    for (const [dc, dr] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [0, 2]]) {
      const w = D(m.ram[0x3d] + dc, m.ram[0x3c] + dr);
      if (w >= 0) best = Math.min(best, w + 1);
    }
    return best;
  };
  const energy = () => m.ram[0xd8] | (m.ram[0xd9] << 8);
  const outcome = (): 'exit' | 'dead' | null => (m.ram[0x75] & 0x80 ? 'exit' : energy() ? null : 'dead');
  const start = d.run.frame;
  let best = at(), bestAt = d.save(), tries = 0;
  const marks: { best: number; at: ReturnType<Driver['save']> }[] = [];
  const W = Number(process.env.EW ?? 2);
  // CW: the ceiling `$DA/$DB` weighed too (an enemy shot down raises it, the shield takes 30 off it,
  // STATUS §4), since the energy carries over to the next level and is refilled only up to it.
  const ceiling = () => m.ram[0xda] | (m.ram[0xdb] << 8);
  const CW = Number(process.env.CW ?? 0);
  const score = () => at() * 10 - energy() * W - ceiling() * CW;
  let deadEnds = 0, deadEndBest = Infinity;
  while (d.run.frame - start < maxFrames) {
    // A piece of steering, with the shield held and without, or one way held (the field does not
    // see enemies, nor a ledge the robot cannot fall past): the one nearer with more energy left.
    const here = d.save();
    let o: 'exit' | 'dead' | null = null;
    let chosen: ReturnType<Driver['save']> | null = null, chosenScore = Infinity, chosenO: typeof o = null;
    for (const way of STEER_WAYS) {
      d.load(here);
      let oo: typeof o = null;
      for (let i = 0; i < CHUNK && !oo; i++) {
        d.step(() => (way < 0 ? steer(m, D, d.run.frame) | (way === -2 ? K.B : 0) : way | K.A));
        oo = outcome();
      }
      const sc = oo === 'exit' ? -Infinity : oo === 'dead' ? Infinity : score();
      if (sc < chosenScore || !chosen) { chosenScore = sc; chosen = d.save(); chosenO = oo; }
      if (oo === 'exit') break;
    }
    d.load(chosen!);
    o = chosenO;
    if (o === 'exit') return true;
    const now = at();
    if (now < deadEndBest) { deadEnds = 0; deadEndBest = Infinity; }
    if (o !== 'dead' && now < best) {
      if (d.run.frame - (marks.at(-1)?.at.frame ?? -999) > 120) marks.push({ best, at: bestAt });
      best = now; bestAt = d.save(); tries = 0;
      continue;
    }
    if (o !== 'dead' && d.run.frame - bestAt.frame < 2 * CHUNK) continue;
    // Stuck (or dead): back to where it was nearest, and try two held pads.
    tries++;
    const len = 16 * (1 + Math.min(tries - 1, 3));
    let pick: ReturnType<Driver['save']> | null = null, pickScore = Infinity;
    for (const a of ACTIONS) for (const b of ACTIONS) {
      d.load(bestAt);
      let o: string | null = null;
      for (let i = 0; i < 2 * len && !o; i++) {
        d.step(() => (i < len ? a : b) | K.A);
        o = outcome();
      }
      if (o === 'dead') continue;
      const sc = o === 'exit' ? -1e9 : score() + Math.random() * 3;
      if (sc < pickScore) { pickScore = sc; pick = d.save(); }
    }
    if (!pick) {
      // Each dead end in a row goes back one mark further (the steering from a mark is the same
      // every time, so going back to the same one would find the same dead end).
      deadEnds++; deadEndBest = Math.min(deadEndBest, best);
      let back = marks.pop();
      for (let k = 1; k < deadEnds && marks.length; k++) back = marks.pop();
      if (!back || deadEnds > 12) { console.log(`  dead end at frame ${bestAt.frame}`); return false; }
      console.log(`  every way dies at ${bestAt.frame}: back to ${back.at.frame} (${deadEnds} in a row)`);
      d.load(back.at); best = back.best; bestAt = back.at; tries = 4;
      continue;
    }
    d.load(pick);
    if (pickScore <= -1e8) return true;
    const d2 = at();
    console.log(`  stuck at dist ${best} (frame ${bestAt.frame}), try ${tries}: ${len}-frame pads → dist ${d2}, energy ${energy()}`);
    if (d2 < best) { best = d2; tries = 0; }
    bestAt = d.save();
    if (tries > Number(process.env.TRIES ?? 12)) { console.log('  gave up'); return false; }
  }
  return false;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = Number(process.argv[2] ?? 1);
  mkdirSync('runs', { recursive: true });
  // Power-on, Start held on movie frames 196-199, then nothing while the jet flies in.
  const prefix: number[] = [];
  for (let f = 0; f < 200; f++) prefix.push(f >= 195 && f < 199 ? K.start : 0);
  // RESUME=1: go on from the end of the movie already written (a level under control there).
  const resume = !!process.env.RESUME;
  if (!resume) writeFm2('fceux/route.fm2', prefix, 'our own run (src/route.ts)');
  const run = new Run();
  run.to(resume ? run.pads.length - 1 : prefix.length - 2);
  const d = new Driver(run);
  const save = () => writeFm2('fceux/route.fm2', run.pads.slice(1, run.frame + 2), 'our own run (src/route.ts)');
  // The jet's flight in: nothing pressed until the robot stands at column $31.
  // Control is the main loop running ($9496, JSR $95B4 every turn of it, STATUS §2).
  let inLoop = false;
  run.m.hooks.exec = (pc) => { if (pc === 0x9496) inLoop = true; };
  // After an exit, the flight to the next map: until the level number has changed and the main
  // loop runs again.
  const waitControl = (from = -1) => {
    for (let i = 0; i < 4000; i++) {
      inLoop = false;
      d.step(() => 0);
      if (inLoop && !(m().ram[0x75] & 0x80) && m().ram[0x74] !== from) return;
    }
  };
  const m = () => run.m;
  if (!resume) waitControl();
  for (let level = 1; level <= levels; level++) {
    console.log(`level ${m().ram[0x74]} (map ${m().ram[0x72]}) from frame ${run.frame}, at ${m().ram[0x3d].toString(16)},${m().ram[0x3c].toString(16)}`);
    const t = Date.now();
    const found = searchLevel(d);
    console.log(`  ${found ? `exit on frame ${run.frame}` : 'failed'} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
    save();
    if (!found) break;
    waitControl(m().ram[0x74]);
    save();
  }
}
