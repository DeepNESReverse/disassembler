/**
 * Geesk, GJJJGJJJ & aiqiyou's TAS packed for the maps' page, from this NES's replay of it (in step
 * with FCEUX, STATUS §3).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts; 0 off a map)   1 shown: 1 while the field (lines 0-191) is the map
 *   at the place below   2-3 x, 4-5 y: where the field's top-left lies on the area's map, int16
 *   6 PPUCTRL  7 PPUMASK (line 100)   8-9 the field's nametable x (0-511), 10-11 its nametable y
 *   (0-479) at line 0, from line 100's scroll   12 the number of CHR bank runs, 16-87 the runs:
 *   9 bytes each, the first line and the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y (int16)
 *   on the page's level (the same: a level is one map)   96-351 the sprite memory   352-383 the
 *   palette   384-4479 the four nametables (mirroring applied)   4480-4500 the field's scroll by
 *   lines: a count and up to 4 runs (first line, x u16, y at line 0 u16)
 * and the frame's sound-chip writes with their owner (`EFFECT_SLOTS`).
 *
 * The place: the camera (level.ts `cameraOf`: `$0762:$0761`, `$0764`, `$0763` from the screen
 * list's start the game uses now, STATUS §4) moved to agree with the
 * scroll the field was drawn with (the NMI sets it before the game moves the camera), modulo 256
 * across and 240 down. Shown: the frame's tiles agree with the map there on more than half of the
 * field.
 *
 * Out: out/levels/take.bin.gz — "BDTK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * - $4000 | owner, u8 value). And out/levels/tas.json, the turtles' paths per page level:
 * segments of [x, y, frame], each turtle's own (Donatello pad 1, `$0478`/`$0496`; Raphael pad 2,
 * `$0479`/`$0497`: their x on the screen and the y of their feet on the ground, STATUS §4), cut
 * where they jump.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { area, cameraOf, tileAt, type Area } from './level.ts';
import { LEVELS, pageOf } from './maps.ts';
import { BANKS, FIELD, MAP, NT, OAM, PAL, SCROLL, SIZE } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
/**
 * The sound's owner: the driver's slot `$011B` as it writes (its register writer `$AC8E`-`$ACB4`,
 * the channel's offset in `$0121`; STATUS §6). The scene-clear tune plays on slots 1 and 4 alone,
 * so 1 (pulse 2), 2 (triangle), 4 (pulse 1) and 5 (noise) are the music's ($40); slot 0 plays on
 * pulse 1 over the music (`$AD2E`: while `$0110` is set the music's pulse-1 writes are dropped) and
 * slot 3 plays the voices through the DMC: the effects' ($80).
 */
const EFFECT_SLOTS = new Set([0, 3]);
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a === 0x2007 && m.vramAddress >= 0x2000 && (m.vramAddress & 0x3ff) < 0x3c0) ntWrites++;
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  writes.push((a - 0x4000) | (EFFECT_SLOTS.has(m.ram[0x11b]) ? 0x80 : 0x40), v);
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
  if (line === 100) {
    state[6] = ppu.ctrl;
    state[7] = ppu.mask;
    state.set(nes.oam, OAM);
    state.set(ppu.palette, PAL);
    for (let n = 0; n < 4; n++) state.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), NT + n * 0x400);
  }
};

/** The tile and palette the frame shows at screen pixel (sx, sy), through line sy's scroll. */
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

/** The field's scroll runs (lines with the same nametable place). */
function bands() {
  const fy = (y: number, l: number) => (((y - l) % 480) + 480) % 480;
  let n = 0;
  for (let l = 0; l < FIELD; l++) {
    const x = m.lineX[l] & 511;
    const y = fy(m.lineY[l], l);
    const b = SCROLL + 1 + 5 * (n - 1);
    if (n === 0 || state[b + 1] !== (x & 255) || state[b + 2] !== x >> 8 || state[b + 3] !== (y & 255) || state[b + 4] !== y >> 8) {
      if (n === 4) break;
      state.set([l, x & 255, x >> 8, y & 255, y >> 8], SCROLL + 1 + 5 * n++);
    }
  }
  state[SCROLL] = n;
}

/**
 * Lines drawn with line 100's scroll: the band laid on the map. Area 11's blimp is a band of its
 * own above the roofs (lines 6-89 on movie frame 76 000, from another place of the nametables).
 */
const withMap = new Uint8Array(240);
function bandOf100() {
  const fy = (y: number, l: number) => (((y - l) % 480) + 480) % 480;
  for (let l = 0; l < 240; l++) withMap[l] = +(m.lineX[l] === m.lineX[100] && fy(m.lineY[l], l) === fy(m.lineY[100], 100));
}

/** Tiles of the map apart with the field's top-left at (x, y), and how many were looked at. */
function misses(a: Area, x: number, y: number): { n: number; all: number } {
  let n = 0;
  let all = 0;
  for (let ty = Math.max(0, Math.ceil(y / 8)); ty * 8 - y + 8 <= FIELD; ty++) {
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx * 8 - x + 8 <= 256; tx++) {
      const want = tileAt(a, tx, ty);
      if (!want) continue;
      const line = ty * 8 - y;
      if (!withMap[line] || !withMap[line + 7]) continue;
      all++;
      const p = shownAt(tx * 8 - x, line);
      const q = shownAt(tx * 8 - x + 7, line + 7);
      if (p.tile !== want.tile || p.palette !== want.palette || q.tile !== want.tile || q.palette !== want.palette) n++;
    }
  }
  return { n, all };
}

const areas = new Map<number, Area>();
const total = run.pads.length;
const states = new Uint8Array((total + 1) * SIZE);
const sounds: number[][] = [];
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
const lastPt: ([number, number, number] | null)[] = [null, null];
const lastN = [0, 0];
/** Each turtle's segment being drawn. */
const current: ([number, number, number][] | null)[] = [null, null];
let shownFrames = 0;
const put16 = (b: number, i: number, v: number) => ((states[b + i] = v & 255), (states[b + i + 1] = (v >> 8) & 255));
const wrap = (d: number, m: number) => ((((d % m) + m + m / 2) % m) - m / 2);
let prev = m.ram.slice();
/** The area of the frame before, and the frame the area last changed on. */
let lastLv = -1;
let areaFrom = 0;
/** Nametable tiles written since the area changed, and the field's scroll then. */
let ntWrites = 0;
let areaPlane = [0, 0];
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) {
    prev = m.ram.slice();
    run.to(f);
  }
  const r = m.ram;
  const lv = prev[0x58];
  if (lv !== lastLv) (areaFrom = f), (lastLv = lv), (ntWrites = 0), (areaPlane = [m.lineX[100], (((m.lineY[100] - 100) % 480) + 480) % 480]);
  const n = f > 500 && lv === r[0x58] ? pageOf(lv) : 0;
  state[0] = n;
  state[12] = runs;
  const planeX = m.lineX[100];
  const planeY = (((m.lineY[100] - 100) % 480) + 480) % 480;
  (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
  bands();
  bandOf100();
  const b = f * SIZE;
  states.set(state, b);
  sounds.push(writes.slice());
  let shown = 0;
  let at = { x: 0, y: 0 };
  if (n && state[7] & 0x08) {
    if (!areas.has(lv)) areas.set(lv, area(lv));
    const a = areas.get(lv)!;
    const { x: camX, y: camY } = cameraOf(a, prev);
    const x = camX + wrap(planeX - camX, 256);
    const y = camY + wrap(planeY - camY, 240);
    const t = misses(a, x, y);
    // Not the area's own picture: the first frames after an area change still show the last one
    // (areas 12 and 13 share their screens: frames 85 941-85 970 matched area 13's row 0 at the
    // old camera's x, src/experiments/placed-frames.ts 14, where.ts). An area's picture is there
    // once the game has drawn 256 tiles of it or the scroll has moved since the change. (The
    // scroll may sit off the camera for good: area 7's is 64 px right of it, camera-lag.ts.)
    const settled = f - areaFrom >= 2 && (ntWrites >= 256 || planeX !== areaPlane[0] || planeY !== areaPlane[1]);
    if (settled && t.all > 0 && t.n * 2 < t.all) {
      shown = 1;
      at = { x, y };
    }
  }
  states[b + 1] = shown;
  put16(b, 2, at.x), put16(b, 4, at.y), put16(b, MAP, at.x), put16(b, MAP + 2, at.y);
  if (shown) {
    shownFrames++;
    shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
    if (!trails.has(n)) trails.set(n, []);
    const segs = trails.get(n)!;
    for (const p of [0, 1]) {
      // The turtle's feet: x on the screen, the ground y (STATUS §4); the field starts at `at`.
      const pt: [number, number, number] = [at.x + r[0x478 + p], at.y + r[0x496 + p], f];
      const lp = lastPt[p];
      // Two turtles share the level's list of segments, each adding to its own current one.
      if (!lp || n !== lastN[p] || f - lp[2] > 2 || Math.abs(pt[0] - lp[0]) > 24 || Math.abs(pt[1] - lp[1]) > 24) {
        current[p] = [];
        segs.push(current[p]!);
      }
      current[p]!.push(pt);
      lastPt[p] = pt;
      lastN[p] = n;
    }
  } else {
    lastPt[0] = lastPt[1] = null;
  }
  if (f % 5000 === 0) console.log(`frame ${f}`);
}

const out: number[] = [];
const u16 = (v: number) => out.push(v & 255, (v >> 8) & 255);
for (const ch of 'BDTK') out.push(ch.charCodeAt(0));
out.push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
u16(SIZE);
const last = new Uint8Array(SIZE);
for (let f = 0; f <= total; f++) {
  const cur = states.subarray(f * SIZE, (f + 1) * SIZE);
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (cur[i] !== last[i]) diff.push(i);
  last.set(cur);
  u16(diff.length);
  for (const i of diff) u16(i), out.push(cur[i]);
  u16(sounds[f].length / 2);
  for (const v of sounds[f]) out.push(v);
}
const raw = Uint8Array.from(out);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) paths[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({
    source: "Geesk, GJJJGJJJ & aiqiyou's two-player TAS (TASVideos 4420M), played in FCEUX and replayed on the headless NES in step with it",
    levels: paths,
  }) + '\n',
);
console.log(`${total} frames, ${shownFrames} with the field shown; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n} (${LEVELS[n - 1].label}): ${k} frames shown`);
