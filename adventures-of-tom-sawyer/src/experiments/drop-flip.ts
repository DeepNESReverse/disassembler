/**
 * The only use of a random number on the river (`$BC11`, bank 1): a beaten enemy leaves item `$32`
 * when the number is `$E0` or more (one in eight), else `$31`. This plays the movie with a timing
 * (`timing-try.ts`, `DMA=q`) and turns the outcome of one draw at a time the other way (at `$BC14`,
 * `A` set to `$FF` or `$00`), then scores the game against the TAS's video from `SCORE_FROM` to
 * `UNTIL` (`encode-compare.ts`: the picture and the HUD's pickups), to find the draw that NesHawk's
 * game had the other way.
 *   DMA=q SCORE_FROM=11440 UNTIL=11800 node … src/experiments/drop-flip.ts <from> <to>
 * `FLIPS=f,…` turns those draws (by frame) first, for every try.
 */
import { loadState, saveState } from '../machine.ts';
import { corr, encodeFrame, ourFrame } from './encode-compare.ts';
import { timedRun } from './timing-try.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const UNTIL = Number(process.env.UNTIL ?? 11800);
const SCORE_FROM = Number(process.env.SCORE_FROM ?? 11440);
const OFFSET = 120;
const fixed = new Set((process.env.FLIPS ?? '').split(',').filter(Boolean).map(Number));
const run = timedRun(
  process.env.DMA ?? 'q',
  Number(process.env.NMI ?? 0),
  Number(process.env.LEAD ?? 0),
);
const m = run.m as unknown as {
  hooks: { exec?: (pc: number) => void };
  nes: { cpu: { a: number } };
};
let flip = -1;
const draws: number[] = [];
m.hooks.exec = (pc) => {
  if (pc !== 0xbc14) return;
  const f = run.frame + 1;
  if (!draws.includes(f)) draws.push(f);
  if (f === flip || fixed.has(f)) m.nes.cpu.a = m.nes.cpu.a >= 0xe0 ? 0x00 : 0xff;
};
const HUD = [26, 8, 42, 13];
const crop = (a: Float32Array, [x0, y0, x1, y1]: number[]) => {
  const out = new Float32Array((x1 - x0) * (y1 - y0));
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) out[(y - y0) * (x1 - x0) + x - x0] = a[y * 128 + x];
  let mean = 0;
  for (const v of out) mean += v;
  mean /= out.length;
  let n = 0;
  for (let i = 0; i < out.length; i++) n += (out[i] -= mean) ** 2;
  n = Math.sqrt(n) || 1;
  return out.map((v) => v / n);
};
const encode = new Map<number, Float32Array>();
for (let f = SCORE_FROM; f <= UNTIL; f += 4) encode.set(f, encodeFrame(f + OFFSET));
const score = () => {
  let h = 0;
  let worst = 1;
  let n = 0;
  for (let f = SCORE_FROM; f <= UNTIL; f += 4) {
    run.to(f);
    const ours = ourFrame(run.m.ppu.pixels);
    const c = corr(crop(ours, HUD), crop(encode.get(f)!, HUD));
    if (c !== 0) {
      h += c;
      worst = Math.min(worst, c);
      n++;
    }
  }
  return [h / n, worst];
};

run.to(from - 1);
const state = saveState(run.m);
// The draws in [from, UNTIL] as this timing makes them.
const [h0, w0] = score();
const list = draws.filter((f) => f >= from && f <= to);
console.log(`draws ${list.join(' ')}; none: hud ${h0.toFixed(4)} worst ${w0.toFixed(3)}`);
for (const f of list) {
  flip = f;
  loadState(run.m, state);
  run.frame = from - 1;
  const [h, w] = score();
  console.log(`flip ${f}: hud ${h.toFixed(4)} worst ${w.toFixed(3)}`);
}
