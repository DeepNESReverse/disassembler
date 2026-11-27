/**
 * 0xwas's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX, STATUS §3),
 * after Mighty Final Fight's take-pack.ts.
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from:
 *   0 the page level (1: the field; 0 before the round)   1 shown: 1 while the frame is the field
 *   2-3 x, 4-5 y: where the frame's top-left lies on the field's map (int16)   6 PPUCTRL   7 PPUMASK
 *   (both at line 140)   8-9 the plane x and 10-11 the plane y line 0 starts from (one scroll for the
 *   whole frame: no split)   16-271 the sprite memory   272-303 the palette   304-1327 the nametable
 *   at `$2000`, 1328-2351 the one at `$2800` (horizontal mirroring: the other two are these)
 * and the frame's sound-chip writes, each with its owner: the driver plays two streams (STATUS §6),
 * A started by `$FD7A` and stepped by `$FDC8`, B started by `$FD9C` and stepped by `$FE00`, each with
 * an id in A; ids 0 and 10 are the two tunes (music, $40), the rest effects ($80).
 *
 * The place (check.ts): the frame's top line lies at the field y of the first of its plane row's
 * class mod 480 at or below the row the game built last (`$18` of page `$16`); its left column at
 * the field column of plane column `lineX[0]` (`(n + 16 − $17) mod 32 + $17`).
 *
 * Out: out/levels/take.bin.gz — "FLTK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * − $4000 | owner, u8 value). And out/levels/tas.json, the soldier's way: segments of [x, y, frame],
 * his sprite's middle (`$26 + 8`, `$27 + 17`: the top-left of his sprites is `$26`, `$27` + 1,
 * `src/experiments/hero-cells.ts`), cut where it jumps.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { PAGES, ROWS } from './level.ts';

export const SIZE = 2352;
export const OAM = 16, PAL = 272, NT = 304;
/** The first frame of the round's field (the run presses Start at power-on; check.ts from 5). */
export const FIRST = 5;

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
const owner = { a: 0, b: 0 };
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
  if (p === 0xfd7a) owner.a = m.nes.cpu.a === 0 || m.nes.cpu.a === 10 ? 0x40 : 0x80;
  if (p === 0xfd9c) owner.b = m.nes.cpu.a === 0 || m.nes.cpu.a === 10 ? 0x40 : 0x80;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const who = pc >= 0xfdc8 && pc < 0xfe00 ? owner.a : pc >= 0xfe00 && pc < 0xfe36 ? owner.b : 0;
  writes.push((a - 0x4000) | who, v);
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 140) {
    state[6] = ppu.ctrl;
    state[7] = ppu.mask;
    state.set(nes.oam, OAM);
    state.set(ppu.palette, PAL);
    state.set(ppu.vram.subarray(ppu.bank(0), ppu.bank(0) + 0x400), NT);
    state.set(ppu.vram.subarray(ppu.bank(2), ppu.bank(2) + 0x400), NT + 0x400);
  }
};

const total = run.pads.length;
const chunks: Buffer[] = [];
let chunk = Buffer.alloc(1 << 20);
let used = 0;
const push = (...bytes: number[]) => {
  if (used + bytes.length > chunk.length) {
    chunks.push(chunk.subarray(0, used));
    chunk = Buffer.alloc(1 << 20);
    used = 0;
  }
  for (const v of bytes) chunk[used++] = v;
};
const u16 = (v: number) => push(v & 255, (v >> 8) & 255);
for (const ch of 'FLTK') push(ch.charCodeAt(0));
push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
u16(SIZE);
const prev = new Uint8Array(SIZE);
const put16 = (i: number, v: number) => ((state[i] = v & 255), (state[i + 1] = (v >> 8) & 255));
const segments: [number, number, number][][] = [];
let lastPt: [number, number, number] | null = null;
let shownFrames = 0;
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const shown = f >= FIRST && (state[7] & 0x08) !== 0 ? 1 : 0;
  state[0] = f >= FIRST ? 1 : 0;
  state[1] = shown;
  const planeX = m.lineX[0] & 511;
  const planeY = m.lineY[0];
  put16(8, planeX), put16(10, planeY);
  let x = 0, y = 0;
  if (shown) {
    const built = (PAGES - 1 - r[0x16]) * ROWS * 8 + (r[0x18] & 0x1f) * 8;
    y = built + ((((planeY - built) % 480) + 480) % 480);
    const left = r[0x17];
    x = (((((planeX & 255) >> 3) + 16 - left) & 31) + left) * 8 + (planeX & 7);
  }
  put16(2, x), put16(4, y);
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (state[i] !== prev[i]) diff.push(i);
  prev.set(state);
  u16(diff.length);
  for (const i of diff) u16(i), push(state[i]);
  u16(writes.length / 2);
  for (const v of writes) push(v);
  if (!shown) {
    lastPt = null;
    continue;
  }
  shownFrames++;
  const pt: [number, number, number] = [x + r[0x26] + 8, y + r[0x27] + 17, f];
  if (!lastPt || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segments.push([]);
  segments[segments.length - 1].push(pt);
  lastPt = pt;
}

chunks.push(chunk.subarray(0, used));
const raw = Buffer.concat(chunks);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({
    source: "0xwas's TAS (TASVideos 2127M, fceux/0xwas-front-line.fm2), replayed on the headless NES in step with FCEUX",
    levels: { 1: { segments: segments.filter((g) => g.length > 1), frames: shownFrames } },
  }) + '\n',
);
console.log(`${total} frames, ${shownFrames} shown on the field; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
