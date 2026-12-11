/**
 * feos's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX, STATUS §3).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts; 0 off a map)   1 shown: 1 while the frame is the map at the place
 *   below   2-3 x, 4-5 y: where the frame's top-left lies on the page level's map, int16   6 PPUCTRL
 *   7 PPUMASK (line 140)   8-9 the nametable x (0-511), 10-11 y (0-479) at line 0, from line 140's
 *   scroll   12 the number of CHR bank runs   13 the field's first line (0)   14 the stage (`$72` + 1)
 *   whose joined map the frame is on (src/compose.ts; 0 none)   16-87 the runs: 9 bytes
 *   each, the first line and the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y (int16) on the
 *   page's level   92-95 x, y (int16) on the stage joined   96-351 the sprite memory   352-383 the palette   384-4479 the four nametables
 *   (mirroring applied)   4480-4510 the scroll by lines: a count and up to 6 runs (first line,
 *   x u16, y at line 0 u16)
 * and the frame's sound-chip writes (owner 0: music and effects are not told apart yet, STATUS debt).
 *
 * The place: the camera (src/camera.ts) less the page level's cut (maps.ts cropOf); in the two
 * fights drawn in the background (compose.ts DRAWN_BOSSES), the boss room's cell. Shown: the game
 * plays (`$40` = 4) a play area (the last `$D903` header, looks.ts isPlayArea), rendering is on and
 * the frame's tiles agree with the area's on more than half of the screen (the two fights: rendering on).
 *
 * Out: out/levels/take.bin.gz — "T2TK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * - $4000 | owner, u8 value). And out/levels/tas.json, Chip's path per page level: segments of
 * [x, y, frame] (slot 0's place on the screen, `$0320:$0314` and `$0308:$02FC`, plus the RAM's
 * camera, STATUS §6), cut where it jumps; and out/levels/tas-joined.json, the same per stage on the
 * stages joined (src/compose.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { area, block, screenBlock, type Area } from './level.ts';
import { cameraOf, ramCamera } from './camera.ts';
import { LEVELS, cropOf, pageOf } from './maps.ts';
import { isPlayArea } from './looks.ts';
import { BANKS, JOINED, JOINED_LEVEL, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE } from './take-pack-layout.ts';
import { DRAWN_BOSSES, joined, joinedPlace } from './compose.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
let header = -1;
const cpu = m.nes.cpu as unknown as { a: number; y: number };
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  if (p === 0xd903) header = cpu.a | (cpu.y << 8);
};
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

/** The decoded tile at world tile (tx, ty) of an area (no block list: it only has to agree mostly). */
function tileAt(a: Area, tx: number, ty: number) {
  if (tx < 0 || ty < 0 || tx >= 256 || ty >= 240) return undefined;
  const cell = Math.floor(ty / 30) * 8 + Math.floor(tx / 32);
  if (a.cells[cell] < 0) return undefined;
  const b = screenBlock(a.cells[cell], (tx % 32) >> 1, (ty % 30) >> 1);
  return { tile: block(a.set, b).tiles[(tx & 1) | ((ty & 1) << 1)] };
}

/** How many of the screen's tiles (every other one) are the area's with the frame at world (x, y). */
function matching(a: Area, x: number, y: number): number {
  let ok = 0;
  let all = 0;
  for (let sy = 4; sy < 236; sy += 16) {
    for (let sx = 4; sx < 256; sx += 16) {
      const t = tileAt(a, (x + sx) >> 3, (y + sy) >> 3);
      if (!t) continue;
      const px = (m.lineX[sy] + sx) & 511;
      const py = m.lineY[sy] % 480;
      const nt = (px >> 8) | (py >= 240 ? 2 : 0);
      all++;
      if (ppu.vram[ppu.bank(nt) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)] === t.tile) ok++;
    }
  }
  return all ? ok / all : 0;
}

const areas = new Map<number, Area>();
const areaOf = (h: number) => (areas.has(h) ? areas.get(h)! : areas.set(h, area(h)).get(h)!);
const crops = LEVELS.map((l) => cropOf(l.grid));
// The stages joined: a place of a part's grid → the stage's joined map (null: the part not laid there).
const joins = Array.from({ length: 9 }, (_, i) => joined(i + 1));
const joinedOf = (stage: number, h: number) => (stage >= 1 && stage <= 9 ? joinedPlace(joins[stage - 1], h) : null);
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
let lastPt: [number, number, number] | null = null;
let lastN = 0;
const trailsJ = new Map<number, [number, number, number][][]>();
let lastJ: [number, number, number] | null = null;
let lastS = 0;
let shownFrames = 0;
const put16 = (i: number, v: number) => ((cur[i] = v & 255), (cur[i + 1] = (v >> 8) & 255));
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const play = r[0x40] === 4 && isPlayArea(header);
  const a = play ? areaOf(header) : null;
  const n = a ? pageOf(a.grid) : 0;
  const stage = r[0x72] + 1;
  const toJoined = a ? joinedOf(stage, header) : null;
  state[0] = n;
  state[JOINED_LEVEL] = toJoined ? stage : 0;
  state[12] = runs;
  const planeX = m.lineX[140];
  const planeY = (((m.lineY[140] - 140) % 480) + 480) % 480;
  (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
  bands();
  state[13] = 0;
  cur.set(state);
  let shown = 0;
  let at = { x: 0, y: 0 };
  let jat = { x: 0, y: 0 };
  // Where the frame's top-left lies on the part's grid: the camera — or, in the two fights drawn in
  // the background (the mansion's boss, the robot: STATUS §5), the boss room's cell, the scroll
  // being the boss's: the game's frame is laid over its room while the picture is on.
  let origin: { x: number; y: number } | null = null;
  if (a && n && state[7] & 0x08) {
    if (DRAWN_BOSSES.includes(a.header)) origin = { x: a.startCol * 256, y: a.startRow * 240 };
    else {
      const cam = cameraOf(m);
      if (matching(a, cam.x, cam.y) > 0.5) origin = cam;
    }
  }
  if (origin) {
    shown = 1;
    at = { x: origin.x - crops[n - 1].ox, y: origin.y - crops[n - 1].oy };
    if (toJoined) [jat.x, jat.y] = toJoined(origin.x, origin.y);
  }
  cur[1] = shown;
  put16(2, at.x), put16(4, at.y), put16(MAP, at.x), put16(MAP + 2, at.y);
  put16(JOINED, jat.x), put16(JOINED + 2, jat.y);
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (cur[i] !== prev[i]) diff.push(i);
  prev.set(cur);
  u16(diff.length);
  for (const i of diff) u16(i), push(cur[i]);
  u16(writes.length / 2);
  for (const v of writes) push(v);
  if (!shown) {
    lastPt = null;
    lastJ = null;
  } else {
    shownFrames++;
    shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
    const sxy = (lo: number, hi: number) => ((r[hi] << 8) | r[lo]) << 16 >> 16;
    // Chip on the screen, from the frame's place (the RAM's camera is the first line's: in a fight
    // drawn in the background, the room's cell).
    const rc = DRAWN_BOSSES.includes(header) ? origin! : ramCamera(r);
    const pt: [number, number, number] = [rc.x + sxy(0x314, 0x320) - crops[n - 1].ox, rc.y + sxy(0x2fc, 0x308) - crops[n - 1].oy, f];
    if (!trails.has(n)) trails.set(n, []);
    const segs = trails.get(n)!;
    if (!lastPt || n !== lastN || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segs.push([]);
    segs[segs.length - 1].push(pt);
    lastPt = pt;
    lastN = n;
    // On the stage joined: the same place moved with its part.
    if (toJoined) {
      const [jx, jy] = toJoined(pt[0] + crops[n - 1].ox, pt[1] + crops[n - 1].oy);
      const jp: [number, number, number] = [jx, jy, f];
      if (!trailsJ.has(stage)) trailsJ.set(stage, []);
      const segsJ = trailsJ.get(stage)!;
      if (!lastJ || stage !== lastS || f - lastJ[2] > 2 || Math.abs(jp[0] - lastJ[0]) > 24 || Math.abs(jp[1] - lastJ[1]) > 24) segsJ.push([]);
      segsJ[segsJ.length - 1].push(jp);
      lastJ = jp;
      lastS = stage;
    }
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
  JSON.stringify({ source: "feos's TAS (TASVideos 2044M, fceux/feos-chipndale2-1player.fm2), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
const pathsJ: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [s, segs] of trailsJ) pathsJ[s] = { segments: segs.filter((g) => g.length > 1), frames: segs.reduce((k, g) => k + g.length, 0) };
writeFileSync('out/levels/tas-joined.json', JSON.stringify({ source: "feos's TAS on the stages joined (src/compose.ts)", levels: pathsJ }) + '\n');
console.log(`${total} frames, ${shownFrames} shown on the maps; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n} (${LEVELS[n - 1].label}): ${k} frames shown`);
