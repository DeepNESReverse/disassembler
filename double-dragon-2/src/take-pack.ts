/**
 * Xipo's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX, STATUS §3),
 * after Chip 'n Dale Rescue Rangers' take-pack.ts.
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (the mission, maps.ts; 0 off a map)   1 shown: 1 while the frame is the map at
 *   the place below   2-3 x, 4-5 y: where the frame's top-left lies on the mission's map, int16
 *   6 PPUCTRL   7 PPUMASK (line 140)   8-11 line 140's plane x and y at line 0   12 the number of CHR
 *   bank runs   13 the field's first line (0)   14 the area `$0422` (a room behind a door is shown
 *   by it, maps.ts DOORS)   16-87 the runs: 9 bytes each, the first line and the
 *   1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y (int16) on the page's level   96-351 the sprite
 *   memory   352-383 the palette   384-4479 the four nametables (mirroring applied)   4480-4510 the
 *   scroll by lines: a count and up to 6 runs (first line, x u16, y at line 0 u16)
 * and the frame's sound-chip writes (owner 0: music and effects are not told apart yet, STATUS debt).
 *
 * The place: the camera (camera.ts) on the area's piece of the mission's map (maps.ts). Shown: the
 * status bar's split is there (the field ends between lines 150 and 190), rendering is on, and more
 * than half of the field's tiles are the map's there (seen.ts' `matching`) — or the area has an event
 * page on (area 1's chopper, area 5's tank).
 *
 * Out: out/levels/take.bin.gz — "T2TK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * − $4000 | owner, u8 value). And out/levels/tas.json, Billy's path per page level: segments of
 * [x, y, frame] — x `$77:$80`, the feet's y on the map = the map's height + 1 − (depth `$92` + height
 * `$AD:$B6`) (STATUS §4) — cut where it jumps.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { areaMap, type AreaMap } from './level.ts';
import { cameraOf, mapY } from './camera.ts';
import { matching } from './seen.ts';
import { MISSIONS, TANK_CAMERA, mapArea, missionOf, type Piece } from './maps.ts';
import { BANKS, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const maps = JSON.parse(readFileSync('out/levels/maps.json', 'utf8')).levels as { n: number; pieces: Piece[] }[];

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

const areas = new Map<number, AreaMap>();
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
for (const ch of 'T2TK') push(ch.charCodeAt(0));
push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
u16(SIZE);
const cur = new Uint8Array(SIZE);
const prev = new Uint8Array(SIZE);
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
/** The camera x of the frame before (the chopper fix below). */
let lastCamX: number | null = null;
let lastPt: [number, number, number] | null = null;
let lastN = 0;
let shownFrames = 0;
const put16 = (i: number, v: number) => ((cur[i] = v & 255), (cur[i + 1] = (v >> 8) & 255));
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const area = r[0x422];
  if (!areas.has(area)) areas.set(area, areaMap(area));
  const a = areas.get(area)!;
  const n = f >= 309 ? missionOf(area).n : 0;
  state[0] = n;
  state[14] = area;
  state[12] = runs;
  const planeX = m.lineX[140];
  const planeY = (((m.lineY[140] - 140) % 480) + 480) % 480;
  (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
  bands();
  state[13] = 0;
  cur.set(state);
  let shown = 0;
  let at = { x: 0, y: 0 };
  let piece: Piece | undefined;
  if (n && state[7] & 0x08) {
    const c = cameraOf(m);
    const event = (area === 1 || area === 5) && (r[0x644] | (r[0x645] << 8)) >= 0x400;
    // The tank fight: the camera stands (maps.ts TANK_CAMERA), the field's scroll is the tank driving
    // in; `$D0:$D1` holds the event's own column x on some frames (1 068, 912, …).
    if (area === 5 && event) c.x = TANK_CAMERA;
    // The chopper flying in (area 1): on the frames a column is drawn `$D0:$D1` is that column's x
    // (1 044, 1 052, … every 16th frame from 6 285, `$0400` and up: no x of a 4-page area) — the
    // camera is the frame before's.
    if (area === 1 && event && (r[0xd0] | (r[0xd1] << 8)) >= 0x400 && lastCamX !== null) c.x = lastCamX;
    lastCamX = c.x;
    if (c.bottom >= 150 && c.bottom <= 190 && (event || matching(m, a, c) > 0.5)) {
      piece = maps[n - 1].pieces.find((p) => p.area === mapArea(area))!;
      // The frame's line 0 on the mission's picture (area 13 on area 14's map: the same rows).
      at = { x: piece.x + c.x - piece.sx, y: piece.y + mapY(c, a.rows, 0) - piece.sy };
      shown = 1;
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
  if (!shown || !piece) {
    lastPt = null;
  } else {
    shownFrames++;
    shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
    const wx = r[0x77] | (r[0x80] << 8);
    const up = r[0x92] + (r[0xad] | (r[0xb6] << 8));
    const pt: [number, number, number] = [piece.x + wx - piece.sx, piece.y + a.rows * 240 + 1 - up - piece.sy, f];
    if (!trails.has(n)) trails.set(n, []);
    const segs = trails.get(n)!;
    if (!lastPt || n !== lastN || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segs.push([]);
    segs[segs.length - 1].push(pt);
    lastPt = pt;
    lastN = n;
  }
  if (f % 5000 === 0) console.log(`frame ${f}`);
}

chunks.push(chunk.subarray(0, used));
const raw = Buffer.concat(chunks);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) paths[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: "Xipo's TAS (TASVideos 2481M, fceux/xipo-double-dragon-2.fm2), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
console.log(`${total} frames, ${shownFrames} shown on the maps; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n} (${MISSIONS[n - 1].label}): ${k} frames shown`);
