/**
 * Which frame's idle-loop count NesHawk had one more or one less of (STATUS §2): from a frame of the
 * movie played with a timing (`timing-try.ts`, `DMA=q` by default), `$79` is moved by δ at line 241
 * of each frame f in [from, to] (one `INC $79` more or less before that frame's NMI), and the game is
 * played on to `UNTIL`, scored against the TAS's video (`encode-compare.ts`) on frames `SCORE_FROM`…
 * `UNTIL` every 4: the mean correlation of the picture and of the HUD's pickups. The best come first.
 *   DMA=q SCORE_FROM=11440 UNTIL=11800 node … src/experiments/rng-probe.ts <from> <to> [δ,…]
 * `PRE=f:δ,…` puts in the moves found before.
 */
import { loadState, saveState } from '../machine.ts';
import { corr, encodeFrame, ourFrame } from './encode-compare.ts';
import { timedRun } from './timing-try.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const deltas = (process.argv[4] ?? '-1,1').split(',').map(Number);
const UNTIL = Number(process.env.UNTIL ?? 11800);
const SCORE_FROM = Number(process.env.SCORE_FROM ?? 11440);
const OFFSET = 120;
const pre = new Map(
  (process.env.PRE ?? '')
    .split(',')
    .filter(Boolean)
    .map((x) => x.split(':').map(Number) as [number, number]),
);
const run = timedRun(
  process.env.DMA ?? 'q',
  Number(process.env.NMI ?? 0),
  Number(process.env.LEAD ?? 0),
);
let move: [number, number] | null = null;
const before = run.m.nes.beforeVblank!;
run.m.nes.beforeVblank = () => {
  before();
  // `run.frame` is now the movie frame whose line 241 this is.
  const d = (pre.get(run.frame) ?? 0) + (move && move[0] === run.frame ? move[1] : 0);
  if (d) run.m.ram[0x79] = (run.m.ram[0x79] + d) & 0xff;
};
const encode = new Map<number, Float32Array>();
for (let f = SCORE_FROM; f <= UNTIL; f += 4) encode.set(f, encodeFrame(f + OFFSET));

const HUD = [26, 8, 42, 13];
const crop = (a: Float32Array, [x0, y0, x1, y1]: number[]) => {
  const out = new Float32Array((x1 - x0) * (y1 - y0));
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) out[(y - y0) * (x1 - x0) + x - x0] = a[y * 128 + x];
  let m = 0;
  for (const v of out) m += v;
  m /= out.length;
  let n = 0;
  for (let i = 0; i < out.length; i++) n += (out[i] -= m) ** 2;
  n = Math.sqrt(n) || 1;
  return out.map((v) => v / n);
};
const score = () => {
  let s = 0;
  let h = 0;
  let n = 0;
  for (let f = SCORE_FROM; f <= UNTIL; f += 4) {
    run.to(f);
    const ours = ourFrame(run.m.ppu.pixels);
    const theirs = encode.get(f)!;
    s += corr(ours, theirs);
    h += corr(crop(ours, HUD), crop(theirs, HUD));
    n++;
  }
  return [s / n, h / n];
};

run.to(from - 1);
const state = saveState(run.m);
const results: [string, number, number][] = [];
const tries: ([number, number] | null)[] = [null];
for (let f = from; f <= to; f++) for (const d of deltas) tries.push([f, d]);
for (const t of tries) {
  move = t;
  loadState(run.m, state);
  run.frame = from - 1;
  const [s, h] = score();
  results.push([t ? `${t[0]}:${t[1]}` : 'none', s, h]);
}
results.sort((a, b) => b[1] + b[2] - (a[1] + a[2]));
for (const [k, s, h] of results.slice(0, 12))
  console.log(`${k}: picture ${s.toFixed(4)} hud ${h.toFixed(4)}`);
console.log(
  `none: ${results
    .find((r) => r[0] === 'none')!
    .slice(1)
    .map((x) => (x as number).toFixed(4))
    .join(' ')}`,
);
