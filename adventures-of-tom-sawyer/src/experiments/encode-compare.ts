/**
 * The TAS's own video (TASVideos' encode of 6386M, made by BizHawk frame for frame) against this
 * NES's picture, to see where the game here parts from the TAS's (STATUS §2). The encode is read as
 * 128 × 112 grey frames, made once with
 *   ffmpeg -i tom-sawyer-6386M.mp4 -vf "scale=128:112:flags=area,format=gray" -f rawvideo <out>.gray
 * (`ENCODE=`, default `~/roms/tas/encodes/tom-sawyer-6386M.128x112.gray`; the encode is never put in
 * a repo). This NES's frame is cut to lines 8-231 (the encode's 224) and halved the same way; the two
 * are compared by correlation, so the palettes needn't match.
 *   align: the encode frame best matching each movie frame given, in a window (`WINDOW`, default 3000):
 *     DMA=513 NMI=0 node … src/experiments/encode-compare.ts align <frame> …
 *   profile: the correlation of movie frame f with encode frame f + offset, every `STEP` frames, and
 *   the stretches where it stays under `LOW` (default 0.8):
 *     DMA=513 NMI=0 node … src/experiments/encode-compare.ts profile <offset> [from] [to]
 * `DMA=fceux` plays FCEUX's run (`Run`) instead of a timed one.
 */
import { closeSync, openSync, readSync, statSync } from 'node:fs';
import { Run } from '../run.ts';
import { timedRun } from './timing-try.ts';

const W = 128;
const H = 112;
const SIZE = W * H;
const ENCODE =
  process.env.ENCODE ?? `${process.env.HOME}/roms/tas/encodes/tom-sawyer-6386M.128x112.gray`;
const encodeFrames = Math.floor(statSync(ENCODE).size / SIZE);
const fd = openSync(ENCODE, 'r');

/** The encode's frame `i`, its mean taken off. */
export function encodeFrame(i: number): Float32Array {
  const buf = new Uint8Array(SIZE);
  readSync(fd, buf, 0, SIZE, i * SIZE);
  return centred(Float32Array.from(buf));
}

/** This NES's picture (0xRRGGBB, 256 × 240) as the encode's grey 128 × 112, its mean taken off. */
export function ourFrame(pixels: ArrayLike<number>): Float32Array {
  const out = new Float32Array(SIZE);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const p = pixels[(8 + 2 * y + dy) * 256 + 2 * x + dx];
          s += 0.299 * ((p >> 16) & 255) + 0.587 * ((p >> 8) & 255) + 0.114 * (p & 255);
        }
      out[y * W + x] = s / 4;
    }
  return centred(out);
}

/** `REGION=x0,y0,x1,y1` (in the 128 × 112 frame): compare only that box (the HUD's numbers, say). */
const REGION = (process.env.REGION ?? `0,0,${W},${H}`).split(',').map(Number);

function centred(full: Float32Array): Float32Array {
  const [x0, y0, x1, y1] = REGION;
  const a = new Float32Array((x1 - x0) * (y1 - y0));
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) a[(y - y0) * (x1 - x0) + x - x0] = full[y * W + x];
  let m = 0;
  for (const v of a) m += v;
  m /= a.length;
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    a[i] -= m;
    n += a[i] * a[i];
  }
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < a.length; i++) a[i] /= n;
  return a;
}

export const corr = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

/**
 * How many pixels of the two frames differ by more than `t` (on the 0-1 scale of the centred
 * frames' spread) after the best straight-line fit of ours to theirs: a sprite out of place shows as
 * a few dozen, the palettes' difference as almost none.
 */
export function misses(
  a: Float32Array,
  b: Float32Array,
  t = Number(process.env.MISS ?? 0.03),
): number {
  const k = corr(a, b);
  let n = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(b[i] - k * a[i]) > t) n++;
  return n;
}

export function makeRun(): Run {
  const dma = process.env.DMA ?? '513';
  return dma === 'fceux'
    ? new Run()
    : timedRun(dma, Number(process.env.NMI ?? 0), Number(process.env.LEAD ?? 0));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [mode, ...rest] = process.argv.slice(2);
  const run = makeRun();
  if (mode === 'align') {
    const window = Number(process.env.WINDOW ?? 3000);
    for (const f of rest.map(Number).sort((a, b) => a - b)) {
      run.to(f);
      const ours = ourFrame(run.m.ppu.pixels);
      const scored: [number, number][] = [];
      for (let i = Math.max(0, f - 200); i < Math.min(encodeFrames, f + window); i++)
        scored.push([corr(ours, encodeFrame(i)), i]);
      scored.sort((a, b) => b[0] - a[0]);
      console.log(
        `frame ${f}: ` +
          scored
            .slice(0, 4)
            .map(([c, i]) => `enc ${i} (offset ${i - f}) ${c.toFixed(3)}`)
            .join(', '),
      );
    }
  } else if (mode === 'misses') {
    // Per frame, the pixels out of place (`misses`), every `STEP` frames: `misses <offset> <from> <to>`.
    const [offset, from, to] = rest.map(Number);
    const step = Number(process.env.STEP ?? 1);
    for (let f = from; f <= to; f += step) {
      run.to(f);
      const n = misses(ourFrame(run.m.ppu.pixels), encodeFrame(f + offset));
      console.log(`${f} ${n}`);
    }
  } else if (mode === 'profile') {
    const offset = Number(rest[0]);
    const from = Number(rest[1] ?? 1);
    const to = Number(rest[2] ?? run.pads.length);
    const step = Number(process.env.STEP ?? 1);
    const low = Number(process.env.LOW ?? 0.8);
    let lowFrom = -1;
    let worst = 1;
    for (let f = from; f <= to; f += step) {
      run.to(f);
      if (f + offset >= encodeFrames) break;
      const c = corr(ourFrame(run.m.ppu.pixels), encodeFrame(f + offset));
      if (c < low) {
        if (lowFrom < 0) lowFrom = f;
        worst = Math.min(worst, c);
      } else if (lowFrom >= 0) {
        console.log(`low ${lowFrom}-${f - step} (worst ${worst.toFixed(3)})`);
        lowFrom = -1;
        worst = 1;
      }
      if (f % 1000 < step)
        console.log(
          `frame ${f}: ${c.toFixed(3)} lives ${run.m.ram[0xb0]} stage ${run.m.ram[0xb2]}`,
        );
    }
    if (lowFrom >= 0) console.log(`low ${lowFrom}-end (worst ${worst.toFixed(3)})`);
  }
  closeSync(fd);
}
