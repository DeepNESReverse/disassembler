/**
 * ktwo's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX, STATUS §3).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the map (`$06CD` when the NMI sets the scroll; 255 before the first)   1 shown: 1 while the
 *   field (all 240 lines, one scroll) is the map at the place below
 *   2-3 x, 4-5 y: where the field's top-left lies on the map: the camera `$06D0/$06D1`,
 *   `$06CE/$06CF` as the NMI has them (STATUS §5: the map fits there to the pixel), int16
 *   6 PPUCTRL  7 PPUMASK (line 100)  8-9 the field's plane x (0-511), 10-11 plane y (0-479) at its
 *   top, from line 120's scroll   12 the number of CHR bank runs, 16-87 the runs: 9 bytes each, the
 *   first line and the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y (int16) on the page's
 *   level: 2-5 plus where the map lies on it (src/maps.ts: placeOf, the glued maps)   96-351 the
 *   sprite memory
 *   352-383 the palette   384-4479 the four nametables (mirroring applied)
 * and the frame's sound-chip writes with their owner by the driver entry that made them (STATUS §7):
 * $40 the music's (`$80B0` its step, `$8050` its start), $80 an effect's (`$863A`, `$8666`), 0 else.
 *
 * Shown: the frame's tiles agree with the map at the camera on more than half of the field — or it
 * is the last boss (map 9 with its own CHR banks $58-$5B: the crane is drawn in the background, STATUS
 * §5). The end-of-level card (banks 0, $1D-$1F) and the fades are not.
 *
 * Out: out/levels/take.bin.gz — "BWTK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * - $4000 | owner, u8 value). And out/levels/tas.json, Bart's path per page level: segments of
 * [x, y, frame] on the level (`$057B/$057C`, `$057D/$057E`: the world's coordinates, the level's), cut
 * where it jumps.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { MAPS, mapData, tileAt, type MapData } from './level.ts';
import { placeOf } from './maps.ts';
import { BANKS, FIELD, MAP, NT, OAM, PAL, SIZE } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const maps: MapData[] = Array.from({ length: MAPS }, (_, i) => mapData(i));

const state = new Uint8Array(SIZE);
let pc = 0;
let entry = -1;
const MUSIC = new Set([0x80b0, 0x8050]);
const EFFECT = new Set([0x863a, 0x8666]);
const writes: number[] = [];
const ownerCount = [0, 0, 0];
m.hooks.exec = (p) => {
  pc = p;
  if ((MUSIC.has(p) || EFFECT.has(p) || p === 0x801d || p === 0x860f || p === 0x86bb) && m.prgOffset(p) === 0x20000 + p) entry = p;
};
let nmi = { x: 0, y: 0, map: 255 };
let scrolled = false;
m.hooks.write = (a, v) => {
  if (a === 0x2005 && !scrolled && m.nes.line >= 241) {
    scrolled = true;
    const r = m.ram;
    // Signed: the junk's camera goes to x -1 ($FFFF) at its left end.
    nmi = { x: (((r[0x6d1] << 8) | r[0x6d0]) << 16) >> 16, y: (((r[0x6cf] << 8) | r[0x6ce]) << 16) >> 16, map: r[0x6cd] };
  }
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const owner = MUSIC.has(entry) ? 0x40 : EFFECT.has(entry) ? 0x80 : 0;
  ownerCount[owner === 0x40 ? 1 : owner === 0x80 ? 2 : 0]++;
  writes.push((a - 0x4000) | owner, v);
};
let frameCam = { x: 0, y: 0, map: 255 };
let runs = 0;
let lastBanks = '';
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 0) {
    frameCam = nmi;
    scrolled = false;
    runs = 0;
    lastBanks = '';
  }
  scanline(line);
  if (line < FIELD) {
    const banks = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mapper.chrAt(i * 0x400) >> 10) & 0xff);
    const k = banks.join(',');
    if (k !== lastBanks && runs < 8) {
      lastBanks = k;
      state[BANKS + 9 * runs] = line;
      state.set(banks, BANKS + 9 * runs + 1);
      runs++;
    }
  }
  if (line === 100) {
    state[6] = ppu.ctrl;
    state[7] = ppu.mask;
    state.set(nes.oam, OAM);
    state.set(ppu.palette, PAL);
    for (let n = 0; n < 4; n++) state.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), NT + n * 0x400);
  }
};

/** The tile and palette the frame shows at field pixel (sx, sy), through line sy's scroll. */
function shownAt(sx: number, sy: number) {
  const px = (m.lineX[sy] + sx) & 511;
  const py = m.lineY[sy] % 480;
  const n = (px >> 8) | (py >= 240 ? 2 : 0);
  const col = (px & 255) >> 3;
  const row = (py % 240) >> 3;
  const base = NT + n * 0x400;
  const attr = state[base + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
  return { tile: state[base + row * 32 + col], palette: (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3 };
}

/** Tiles of the map apart at camera (x, y), and how many were looked at (corners, as check.ts). */
function misses(d: MapData, x: number, y: number): { n: number; all: number } {
  let n = 0;
  let all = 0;
  for (let ty = Math.max(0, Math.ceil(y / 8)); ty < d.height * 30 && ty * 8 - y + 8 <= FIELD; ty++) {
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx < d.width * 32 && tx * 8 - x + 8 <= 256; tx++) {
      all++;
      const want = tileAt(d, tx, ty);
      const p = shownAt(tx * 8 - x, ty * 8 - y);
      const q = shownAt(tx * 8 - x + 7, ty * 8 - y + 7);
      if (p.tile !== want.tile || p.palette !== want.palette || q.tile !== want.tile || q.palette !== want.palette) n++;
    }
  }
  return { n, all };
}

const total = run.pads.length;
const states = new Uint8Array((total + 1) * SIZE);
const sounds: number[][] = [];
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
let lastPt: [number, number, number] | null = null;
let lastN = 0;
let shownFrames = 0;
const put16 = (b: number, i: number, v: number) => ((states[b + i] = v & 255), (states[b + i + 1] = (v >> 8) & 255));
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const map = frameCam.map < MAPS ? frameCam.map : 255;
  state[0] = map;
  state[12] = runs;
  const planeX0 = m.lineX[120];
  const planeY0 = (((m.lineY[120] - 120) % 480) + 480) % 480;
  state[8] = planeX0 & 255, (state[9] = planeX0 >> 8), (state[10] = planeY0 & 255), (state[11] = planeY0 >> 8);
  const b = f * SIZE;
  states.set(state, b);
  sounds.push(writes.slice());
  let shown = 0;
  if (map !== 255 && state[7] & 0x08 && placeOf(map)) {
    const { n, all } = misses(maps[map], frameCam.x, frameCam.y);
    const boss = map === 9 && state[BANKS + 1] === 0x58;
    shown = (all > 0 && n * 2 < all) || boss ? 1 : 0;
  }
  states[b + 1] = shown;
  const at = map !== 255 ? placeOf(map) : null;
  put16(b, 2, frameCam.x), put16(b, 4, frameCam.y), put16(b, MAP, frameCam.x + (at?.dx ?? 0)), put16(b, MAP + 2, frameCam.y + (at?.dy ?? 0));
  if (!shown) {
    lastPt = null;
  } else {
    shownFrames++;
    shownCount.set(map, (shownCount.get(map) ?? 0) + 1);
    const r = m.ram;
    // Bart's place is in his world's coordinates (STATUS §8), which are the glued level's as they are.
    const { n } = placeOf(map)!;
    const pt: [number, number, number] = [(r[0x57c] << 8) | r[0x57b], ((r[0x57e] << 8) | r[0x57d]) - 16, f];
    if (!trails.has(n)) trails.set(n, []);
    const segs = trails.get(n)!;
    if (!lastPt || n !== lastN || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segs.push([]);
    segs[segs.length - 1].push(pt);
    lastPt = pt;
    lastN = n;
  }
  if (f % 5000 === 0) console.log(`frame ${f}`);
}

const out: number[] = [];
const u16 = (v: number) => out.push(v & 255, (v >> 8) & 255);
for (const ch of 'BWTK') out.push(ch.charCodeAt(0));
out.push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
u16(SIZE);
const prev = new Uint8Array(SIZE);
for (let f = 0; f <= total; f++) {
  const cur = states.subarray(f * SIZE, (f + 1) * SIZE);
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (cur[i] !== prev[i]) diff.push(i);
  prev.set(cur);
  u16(diff.length);
  for (const i of diff) u16(i), out.push(cur[i]);
  u16(sounds[f].length / 2);
  for (const v of sounds[f]) out.push(v);
}
const raw = Uint8Array.from(out);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
const levels: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) {
  let frames = 0;
  for (const [map, k] of shownCount) if (placeOf(map)?.n === n) frames += k;
  levels[n] = { segments: segs.filter((g) => g.length > 1), frames };
}
writeFileSync('out/levels/tas.json', JSON.stringify({ source: "ktwo's best-ending TAS (TASVideos 6760M, fceux/ktwo-simpsons-the-bart-vs-the-world.fm2), replayed on the headless NES in step with FCEUX", levels }) + '\n');
console.log(`sound writes: ${ownerCount[1]} music, ${ownerCount[2]} effects, ${ownerCount[0]} neither`);
console.log(`${total} frames, ${shownFrames} with the field shown; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [map, n] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   map ${map.toString(16).padStart(2, '0')}: ${n} frames shown`);
