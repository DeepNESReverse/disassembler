/**
 * Our run packed for the maps' page, from this NES playing `fceux/route.fm2` (after Front Line's
 * take-pack.ts).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from:
 *   0 the page level (the map + 1 while a level is played, 0 before)   1 shown: 1 while the frame is
 *   the map   2-3 x, 4-5 y: where the frame's top-left lies on the map (int16)   6 PPUCTRL   7 PPUMASK
 *   (both at line 140)   8-9 the plane x and 10-11 the plane y line 0 starts from (one scroll for the
 *   whole frame)   16-271 the sprite memory   272-303 the palette   304-1327 the nametable at `$2000`,
 *   1328-2351 the one at `$2800` (horizontal mirroring: the other two are these)
 * and the frame's sound-chip writes, each with its owner: music ($40) when the driver writes
 * (`$87D3-$8C7E`, the one tune, STATUS §2), else an effect ($80, the routines at `$928B-$93AD`).
 *
 * The place (check.ts, STATUS §3): `$2000` over `$2800` is the map's whole height, so the frame's
 * top line lies at map y = the plane y; its 32 columns are a ring, so its left column is the map
 * column ≡ the plane's (mod 32) in the 256 pixels round the robot (`$3D` × 8 − 128 on).
 *
 * Out: out/levels/take.bin.gz — "THTK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * − $4000 | owner, u8 value). And out/levels/route.json, the robot's way: segments of [x, y, frame]
 * per level, the middle of its 2×3 (2×2 as the jet) tiles, cut where it jumps.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { HOLD, Run } from './run.ts';
import { NT, OAM, PAL, SIZE } from './take-pack-layout.ts';
import { MAP_W, mapLeft } from './strip.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
let pc = 0;
let inLoop = false;
m.hooks.exec = (p) => {
  pc = p;
  if (p === 0x9496) inLoop = true;
};
m.hooks.write = (a, v) => {
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  writes.push((a - 0x4000) | (pc >= 0x87d3 && pc < 0x8c7f ? 0x40 : 0x80), v);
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
for (const ch of 'THTK') push(ch.charCodeAt(0));
push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
u16(SIZE);
const prev = new Uint8Array(SIZE);
const put16 = (i: number, v: number) => ((state[i] = v & 255), (state[i + 1] = (v >> 8) & 255));
const levels: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
let lastPt: [number, number, number] | null = null;
let shownFrames = 0;
let started = false;
/** Per map (1-5) the first frame the run is on it, and the run's first and last frame shown. */
const mapStart: Record<number, number> = {};
let firstShown: number | undefined, lastShown = 0;
/** The last shown frame's x on the strip. */
let lastX: number | null = null;
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  if (inLoop) started = true;
  // One page level, the five maps glued (src/strip.ts): on from the first turn of the main loop,
  // the flight between maps shown too, on the strip's flight pieces.
  const level = started && r[0x74] >= 1 ? 1 : 0;
  const shown = level && (state[7] & 0x08) !== 0 ? 1 : 0;
  state[0] = level;
  state[1] = shown;
  const planeX = m.lineX[0] & 511;
  const planeY = m.lineY[0];
  put16(8, planeX), put16(10, planeY);
  let x = 0, y = 0, shift = 0;
  if (shown) {
    const from = r[0x3d] * 8 - 128;
    const onMap = from + (((planeX - from) % 256) + 256) % 256;
    // The map's own x, unwrapped onto the strip: the place nearest the last frame's (the jet
    // crosses a map's edge on row $0E and goes on, STATUS §2).
    const base = mapLeft(r[0x72] + 1);
    shift = base;
    if (lastX !== null)
      for (const j of [-1, 1]) if (Math.abs(base + j * MAP_W + onMap - lastX) < Math.abs(shift + onMap - lastX)) shift = base + j * MAP_W;
    x = shift + onMap;
    lastX = x;
    y = planeY;
  }
  put16(2, x), put16(4, y);
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (state[i] !== prev[i]) diff.push(i);
  prev.set(state);
  u16(diff.length);
  for (const i of diff) u16(i), push(state[i]);
  u16(writes.length / 2);
  for (const v of writes) push(v);
  inLoop = false;
  if (!shown) {
    lastPt = null;
    continue;
  }
  shownFrames++;
  const lv = (levels[level] ??= { segments: [], frames: 0 });
  lv.frames++;
  // A map's mark on the run's slider: the first frame the jet is on the map itself (its x on the
  // robot's column on the strip at or past the map's left edge), not on the flight before it.
  const mapN = r[0x72] + 1;
  if (!(mapN in mapStart) && shift + r[0x3d] * 8 >= mapLeft(mapN)) mapStart[mapN] = f;
  firstShown ??= f;
  lastShown = f;
  const pt: [number, number, number] = [shift + r[0x3d] * 8 + 8, r[0x3c] * 8 + (r[0x3e] === 6 ? 12 : 8), f];
  if (!lastPt || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) lv.segments.push([]);
  lv.segments[lv.segments.length - 1].push(pt);
  lastPt = pt;
}

chunks.push(chunk.subarray(0, used));
const raw = Buffer.concat(chunks);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
// The slider's span and the maps' marks on it, for the page before the run is loaded.
writeFileSync('out/levels/run-marks.json', JSON.stringify({ spans: [[1, firstShown, lastShown]], maps: mapStart, cheat: HOLD.from }) + '\n');
for (const l of Object.values(levels)) l.segments = l.segments.filter((g) => g.length > 1);
writeFileSync(
  'out/levels/route.json',
  JSON.stringify({ source: 'our own run (src/route.ts, fceux/route.fm2), played on the headless NES', levels }) + '\n',
);
console.log(`${total} frames, ${shownFrames} shown on the maps; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
