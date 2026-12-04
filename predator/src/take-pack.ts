/**
 * Tompa's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX, STATUS §3).
 * After Tiny Toon Adventures' take-pack.ts.
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts; 0 off a map)   1 shown: 1 while the frame is the map at the place
 *   below   2-3 x, 4-5 y: where the field's top-left (line 32) lies on the page level, int16
 *   6 PPUCTRL   7 PPUMASK (line 140)   8-9 the nametable x (0-511), 10-11 y (0-479) at line 0, from
 *   line 140's scroll   12 the number of CHR bank runs   13 the field's first line (32)   16-87 the
 *   runs: 9 bytes each, the first line and the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y
 *   (int16) on the page's level   96-351 the sprite memory   352-383 the palette   384-4479 the four
 *   nametables (mirroring applied)   4480-4510 the scroll by lines: a count and up to 6 runs (first
 *   line, x u16, y at line 0 u16)
 * and the frame's sound-chip writes (owner 0: music and effects are not told apart yet, STATUS debt).
 *
 * The place: the stage `$000D` and its section `$17` (the section's top on the stage's picture,
 * maps.ts) and the camera `$16:$15` moved to the scroll line 32 was drawn with (as check.ts).
 * Shown: in play (`$0511` = 2), rendering on, and the frame's tiles agree with the map there on more
 * than half of the field.
 *
 * Out: out/levels/take.bin.gz — "T2TK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * - $4000 | owner, u8 value). And out/levels/tas.json, the hero's path per page level: segments of
 * [x, y, frame] (the camera + `$EE`, his screen x; `$EF`, his screen y, + 8 to his middle, less the
 * field's 32 lines), cut where it jumps.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { decodeMap, walk, type MapData } from './level.ts';
import { LEVELS, placeOf } from './maps.ts';
import { BANKS, FIELD_TOP, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };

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

/** How many of the field's tiles (every other one) are the map's with line 0 at world (x, y). */
function matching(zn: MapData, x: number, y: number): number {
  let ok = 0;
  let all = 0;
  for (let sy = FIELD_TOP + 4; sy < 240; sy += 16) {
    for (let sx = 4; sx < 256; sx += 16) {
      const tx = (x + sx) >> 3, ty = (y + sy - FIELD_TOP) >> 3;
      if (tx < 0 || ty < 0 || tx >= zn.w || ty >= zn.h) continue;
      const want = zn.tiles[ty * zn.w + tx];
      const px = (m.lineX[sy] + sx) & 511;
      const py = m.lineY[sy] % 480;
      const nt = (px >> 8) | (py >= 240 ? 2 : 0);
      all++;
      if (ppu.vram[ppu.bank(nt) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)] === want) ok++;
    }
  }
  return all ? ok / all : 0;
}

const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);
/** Line 32's place in the section's map: the camera moved to the scroll the line was drawn with. */
function worldOf(r: Uint8Array) {
  const camX = r[0x15] | (r[0x16] << 8);
  return { x: camX + near(m.lineX[FIELD_TOP] - camX, 512), y: 0 };
}

const stages = new Map(walk().stages.map((s) => [s.number, s]));
const maps = new Map<string, MapData>();
function mapOf(r: Uint8Array): MapData | null {
  const s = stages.get(r[0x0d]);
  if (!s || r[0x17] >= s.sections.length) return null;
  const key = `${s.number}.${r[0x17]}`;
  if (!maps.has(key)) maps.set(key, decodeMap(s, r[0x17]));
  return maps.get(key)!;
}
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
let shownFrames = 0;
/** Per page level: the run's first and last frame on it, and the first frame on each section. */
const spanOf = new Map<number, [number, number]>();
/** The stage the game last loaded (`$0511` = 3): its card follows. */
let loaded = -1;
const sectionStarts = new Map<number, Map<number, number>>();
const put16 = (i: number, v: number) => ((cur[i] = v & 255), (cur[i + 1] = (v >> 8) & 255));
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const map = r[0x511] === 2 ? mapOf(r) : null;
  const place = map ? placeOf(r[0x0d]) : null;
  // The page level: the stage in play, and also on its card ("STAGE n / LIVES n", `$0511` = 5) and
  // the loads around it (3), so the run shows the card where the stage begins (between stages the
  // game shows nothing else; a big stage has no map and is left out). The title screen is mode 5
  // too, with `$000D` = 0: a card counts only after a load of its stage (frames 188 and 1 934).
  if (r[0x511] === 3) loaded = r[0x0d];
  const n = !(r[0x0d] & 0x80) && (r[0x511] === 2 || ([3, 5].includes(r[0x511]) && loaded === r[0x0d])) ? (placeOf(r[0x0d])?.n ?? 0) : 0;
  state[0] = n;
  if (n && !spanOf.has(n)) spanOf.set(n, [f, f]);
  state[12] = runs;
  const planeX = m.lineX[140];
  const planeY = (((m.lineY[140] - 140) % 480) + 480) % 480;
  (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
  bands();
  state[13] = FIELD_TOP;
  cur.set(state);
  let shown = 0;
  let at = { x: 0, y: 0 };
  if (place && state[7] & 0x08) {
    const w = worldOf(r);
    if (matching(map!, w.x, w.y) > 0.5) {
      shown = 1;
      at = { x: w.x, y: place.tops[r[0x17]] };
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
  if (!shown) {
    lastPt = null;
  } else {
    shownFrames++;
    spanOf.set(n, [spanOf.get(n)![0], f]);
    if (!sectionStarts.has(n)) sectionStarts.set(n, new Map());
    const starts = sectionStarts.get(n)!;
    if (!starts.has(r[0x17])) starts.set(r[0x17], f);
    shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
    const camX = r[0x15] | (r[0x16] << 8);
    const pt: [number, number, number] = [camX + r[0xee], place!.tops[r[0x17]] + r[0xef] + 8 - FIELD_TOP, f];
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
  JSON.stringify({ source: "Tompa's TAS (TASVideos 6861M, fceux/tompa-predator.fm2), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
// The slider's marks (src/play/player.js): each stage's span, known before the run is loaded, and
// where the run first enters each of its sections.
writeFileSync(
  'out/levels/run-marks.json',
  JSON.stringify({
    spans: [...spanOf].map(([n, [a, b]]) => [n, a, b]).sort((p, q) => p[1] - q[1]),
    sections: Object.fromEntries([...sectionStarts].map(([n, m]) => [n, [...m].sort((p, q) => p[1] - q[1])])),
  }) + '\n',
);
console.log(`${total} frames, ${shownFrames} shown on the maps; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n} (${LEVELS[n - 1].label}): ${k} frames shown`);
