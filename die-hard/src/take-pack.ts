/**
 * ajfirecracker and Coiser's TAS packed for the maps' page, from this NES's replay of it (in step
 * with FCEUX, STATUS §3). After Predator's take-pack.ts.
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts: the floor index + 1, while the floor's record is loaded; 0 off it)
 *   1 shown: 1 while the frame is the floor at the place below   2-3 x, 4-5 y: the screen's top-left
 *   on the floor, int16   6 PPUCTRL   7 PPUMASK (line 140)   8-11 the nametable x (0-511) and y
 *   (0-479) at line 0   12 the number of CHR bank runs   13 the field's first line (0)   16-87 the
 *   runs (9 bytes: the first line and the 1 KB CHR bank in each slot)   88-91 x, y again   96-351
 *   the sprite memory   352-383 the palette   384-4479 the four nametables   4480-4510 the scroll by
 *   lines
 * and the frame's sound-chip writes (owner 0: music and effects are not told apart yet).
 *
 * The place: the camera from John (`$A1/$A2`, `$A3/$A4`, 240 px a screen), who is always on the
 * screen, and line 0's scroll (as check.ts). Shown: the floor's record and CHR bank in, the
 * background on, and the frame's tiles agree with the floor there on more than half of the screen
 * (a tile the game hides, `$FF`, and a block with a handler count as agreeing: §6).
 *
 * Out: out/levels/take.bin.gz ("T2TK", u32 frames, u16 state size, per frame the changed bytes and
 * the sound writes, as Predator's); out/levels/tas.json, John's path per floor (segments of
 * [x, y, frame], cut where it jumps); out/levels/run-marks.json, the run's visits to each floor.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { blockAt, blockFlags, blockTiles, floor, FLOORS, type Floor } from './level.ts';
import { LEVELS } from './maps.ts';
import { BANKS, FIELD_TOP, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const floors: Floor[] = Array.from({ length: FLOORS }, (_, k) => floor(k));

const state = new Uint8Array(SIZE);
const writes: number[] = [];
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  writes.push(a - 0x4000, v);
};
let runs = 0;
let lastBanks = '';
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 0) {
    runs = 0;
    lastBanks = '';
  }
  scanline(line);
  if (line < 240) {
    const banks = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mapper.chrAt(i * 0x400) >> 10) & 0xff);
    const k = banks.join(',');
    if (k !== lastBanks && runs < 8) {
      lastBanks = k;
      state[BANKS + 9 * runs] = line;
      state.set(banks, BANKS + 9 * runs + 1);
      runs++;
    }
  }
  if (line === 140) {
    state[6] = ppu.ctrl;
    state[7] = ppu.mask;
    state.set(nes.oam, OAM);
    state.set(ppu.palette, PAL);
    for (let n = 0; n < 4; n++) state.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), NT + n * 0x400);
  }
};

/** The scroll runs: where line l's nametable x or (y − l) changes. */
function bands() {
  const fy = (y: number, l: number) => (((y - l) % 480) + 480) % 480;
  let n = 0;
  for (let l = 0; l < 240; l++) {
    const x = m.lineX[l] & 511;
    const y = fy(m.lineY[l], l);
    const b = SCROLL + 1 + 5 * (n - 1);
    if (n === 0 || state[b + 1] !== (x & 255) || state[b + 2] !== x >> 8 || state[b + 3] !== (y & 255) || state[b + 4] !== y >> 8) {
      if (n === RUNS) break;
      state.set([l, x & 255, x >> 8, y & 255, y >> 8], SCROLL + 1 + 5 * n++);
    }
  }
  state[SCROLL] = n;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** The screen's top-left on the floor: the camera from John and line 0's scroll (check.ts). */
function worldOf(r: Uint8Array) {
  const jx = r[0xa1] + 256 * r[0xa2];
  const jy = r[0xa3] + 240 * r[0xa4];
  return { x: jx - mod(jx - m.lineX[0], 256), y: jy - mod(jy - m.lineY[0], 240) };
}

/** How many of the screen's tiles (every other one) are the floor's at world (x, y). */
function matching(f: Floor, x: number, y: number): number {
  let ok = 0;
  let all = 0;
  for (let sy = 4; sy < 240; sy += 16) {
    for (let sx = 4; sx < 256; sx += 16) {
      const tx = (x + sx) >> 3, ty = (y + sy) >> 3;
      if (tx < 0 || ty < 0 || tx >= f.w * 2 || ty >= f.h * 2) continue;
      const b = blockAt(f, tx >> 1, ty >> 1);
      const want = blockTiles(f, b)[(tx & 1) | ((ty & 1) << 1)];
      const px = (m.lineX[sy] + sx) & 511;
      const py = mod(m.lineY[sy], 240);
      const got = ppu.vram[ppu.bank(px >> 8) + (py >> 3) * 32 + ((px & 255) >> 3)];
      all++;
      if (got === want || got === 0xff || blockFlags(f, b)[0]) ok++;
    }
  }
  return all ? ok / all : 0;
}

/** The floor whose record is loaded (`$0497`, `$048F`, `$0485/$0486`), or -1. */
function loadedFloor(r: Uint8Array): number {
  const k = r[0x497];
  if (k >= FLOORS || r[0x48f] !== k) return -1;
  const rec = floors[k].record;
  return (r[0x485] | (r[0x486] << 8)) === (rec[0] | (rec[1] << 8)) ? k : -1;
}

// The movie and the ending after it: the blast on the roof and "YOU WIN" (frame 6352), the pads let go.
const total = run.pads.length + 420;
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
for (const ch of 'T2TK') push(ch.charCodeAt(0));
push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
u16(SIZE);
const cur = new Uint8Array(SIZE);
const prev = new Uint8Array(SIZE);
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
let lastPt: [number, number, number] | null = null;
let lastN = 0;
let shownFrames = 0;
/** The run's visits: [page level, its first frame, its last frame on the map]. */
const visits: [number, number, number][] = [];
const put16 = (i: number, v: number) => ((cur[i] = v & 255), (cur[i + 1] = (v >> 8) & 255));
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const k = loadedFloor(r);
  const n = k >= 0 ? k + 1 : 0;
  state[0] = n;
  state[12] = runs;
  const planeX = m.lineX[140];
  const planeY = (((m.lineY[140] - 140) % 480) + 480) % 480;
  (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
  bands();
  state[13] = FIELD_TOP;
  cur.set(state);
  let shown = 0;
  let at = { x: 0, y: 0 };
  if (k >= 0 && r[0x65] === floors[k].chrBank && state[7] & 0x08) {
    const w = worldOf(r);
    if (matching(floors[k], w.x, w.y) > 0.5) {
      shown = 1;
      at = w;
    }
  }
  cur[1] = shown;
  put16(2, at.x), put16(4, at.y), put16(MAP, at.x), put16(MAP + 2, at.y);
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (cur[i] !== prev[i]) diff.push(i);
  prev.set(cur);
  u16(diff.length);
  for (const i of diff) u16(i), push(cur[i]);
  u16(writes.length / 2);
  for (const v of writes) push(v);
  if (n) {
    const v = visits[visits.length - 1];
    if (!v || v[0] !== n) visits.push([n, f, shown ? f : -1]);
    else if (shown) v[2] = f;
  }
  if (!shown) {
    lastPt = null;
  } else {
    shownFrames++;
    shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
    const pt: [number, number, number] = [r[0xa1] + 256 * r[0xa2], r[0xa3] + 240 * r[0xa4], f];
    if (!trails.has(n)) trails.set(n, []);
    const segs = trails.get(n)!;
    if (!lastPt || n !== lastN || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segs.push([]);
    segs[segs.length - 1].push(pt);
    lastPt = pt;
    lastN = n;
  }
  if (f % 2000 === 0) console.log(`frame ${f}`);
}

chunks.push(chunk.subarray(0, used));
const raw = Buffer.concat(chunks);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) paths[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: "ajfirecracker and Coiser's TAS (TASVideos 4394M, fceux/ajfirecracker-coiser-die-hard.fm2), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
// The slider's marks (src/play/player.js): each visit to a floor, known before the run is loaded.
const spans = visits.filter((v) => v[2] >= 0);
writeFileSync('out/levels/run-marks.json', JSON.stringify({ spans }) + '\n');
console.log(`${total} frames, ${shownFrames} shown on the maps; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   ${LEVELS[n - 1].label}: ${k} frames shown`);
console.log(`visits: ${spans.map(([n, a, b]) => `${LEVELS[n - 1].label.split(' ')[0]} ${a}-${b}`).join(', ')}`);
