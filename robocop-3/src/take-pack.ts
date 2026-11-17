/**
 * dragonxyk's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX,
 * STATUS §3).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts; 0 off a map)   1 shown: 1 while the field (lines 59-226) is the map
 *   at the camera below   2-3 x: the camera (`$84:$77 - $15` as the NMI sets the scroll, STATUS §5),
 *   int16   4-5 y: 0   6 PPUCTRL  7 PPUMASK (line 100)   8-9 the field's nametable x (0-511),
 *   10-11 its nametable y (0-479) at line 0, from line 120's scroll   12 the number of CHR bank
 *   runs, 16-87 the runs: 9 bytes each, the first line and the 1 KB CHR bank in each slot
 *   $0000-$1FFF   88-91 x, y (int16) on the page's level   96-351 the sprite memory   352-383 the
 *   palette   384-4479 the four nametables (mirroring applied)
 * and the frame's sound-chip writes with their owner (STATUS §7): $40 the music's, $80 an
 * effect's, 0 both's (the `$4015` of a start).
 *
 * Shown: the frame's tiles agree with the map at the camera on more than half of the field. The
 * screen between levels, the title and the fades are not.
 *
 * Out: out/levels/take.bin.gz — "RCTK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * - $4000 | owner, u8 value). And out/levels/tas.json, the hero's path per page level: segments of
 * [x, y, frame] (the middle of his body: `$84:$77` + 16, `$91` + 25, on the map), cut where it jumps.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { loadState, saveState, type State } from './machine.ts';
import { detourLayout } from './detours.ts';
import { ROWS, TOP_ROW, hasEntry, ntX, tileAt, type MapData } from './level.ts';
import { levelOf } from './maps.ts';
import { mapOf } from './render.ts';
import { BANKS, FIELD, FIELD_TOP, MAP, NT, OAM, PAL, SIZE } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };

// The sound's owners (STATUS §7): a request (`$47`) starts streams on channels through `$F7C0`
// (X the channel); the level songs and the two four-channel tunes are music, the rest effects. The
// driver steps channel X at `$8050` (bank 6), writing its registers.
const MUSIC_REQUESTS = new Set([0x00, 0x1d, 0x1e, 0x22, 0x23, 0x24, 0x25, 0x26]);
const channelOwner = [0x40, 0x40, 0x40, 0x40, 0x40];
let owner = 0;
const state = new Uint8Array(SIZE);
const writes: number[] = [];
const ownerCount = [0, 0, 0];
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  if (p === 0xf7c0) channelOwner[m.cpu.x & 7] = MUSIC_REQUESTS.has(m.ram[0x47]) ? 0x40 : 0x80;
  else if (p === 0x8050 && m.prgOffset(p) === 0x18050) owner = channelOwner[m.cpu.x & 7] ?? 0;
  else if (p === 0x8006 && m.prgOffset(p) === 0x18006) owner = 0;
};
let nmi = { x: 0, id: '' };
let scrolled = false;
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a === 0x2005 && !scrolled && m.nes.line >= 241) {
    scrolled = true;
    const r = m.ram;
    nmi = { x: ((r[0x84] << 8) | r[0x77]) - r[0x15], id: `l${r[0x03] + 1}a${r[0x1b]}` };
  }
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const o = a === 0x4015 ? 0 : owner;
  ownerCount[o === 0x40 ? 1 : o === 0x80 ? 2 : 0]++;
  writes.push((a - 0x4000) | o, v);
};
let frameCam = { x: 0, id: '' };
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

/** Tiles of the map apart at camera x on the field's lines, and how many were looked at. */
function misses(d: MapData, x: number): { n: number; all: number } {
  let n = 0;
  let all = 0;
  for (let ty = 0; ty < ROWS; ty++) {
    const line = FIELD_TOP + ty * 8;
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx < d.width * 32 && tx * 8 - x + 8 <= 256; tx++) {
      all++;
      const want = tileAt(d, tx, ty);
      const p = shownAt(tx * 8 - x, line);
      const q = shownAt(tx * 8 - x + 7, line + 7);
      if (p.tile !== want.tile || p.palette !== want.palette || q.tile !== want.tile || q.palette !== want.palette) n++;
    }
  }
  return { n, all };
}

const maps = new Map<string, MapData>();
const total = run.pads.length;
// Our walks through the side areas (src/detours.ts) follow the run's frames.
const detours = detourLayout(total);
const count = detours.length ? detours[detours.length - 1].at + detours[detours.length - 1].end - detours[detours.length - 1].pre : total + 1;
const states = new Uint8Array(count * SIZE);
const sounds: number[][] = [];
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
let lastPt: [number, number, number] | null = null;
let lastN = 0;
let shownFrames = 0;
const put16 = (b: number, i: number, v: number) => ((states[b + i] = v & 255), (states[b + i + 1] = (v >> 8) & 255));
const tasPads = run.pads.slice();
const walkCheck = new Map<string, { frames: number; tiles: number; apart: number }>();
const pres = new Map<number, State>();
/** Run frame f of the machine packed as take frame t; on a walk (`only`: its side area), frames on other maps are off the page. */
function packFrame(f: number, t: number, only = '') {
  writes.length = 0;
  if (f > 0) run.to(f);
  const id = frameCam.id;
  const n = id && hasEntry(Number(id[1]), Number(id[3])) && (!only || id === only) ? levelOf(id) : 0;
  state[0] = n;
  state[12] = runs;
  const planeX0 = m.lineX[120];
  const planeY0 = (((m.lineY[120] - 120) % 480) + 480) % 480;
  (state[8] = planeX0 & 255), (state[9] = planeX0 >> 8), (state[10] = planeY0 & 255), (state[11] = planeY0 >> 8);
  const b = t * SIZE;
  states.set(state, b);
  sounds.push(writes.slice());
  let shown = 0;
  if (n && f > 800 && state[7] & 0x08) {
    if (!maps.has(id)) maps.set(id, mapOf(id));
    const d = maps.get(id)!;
    const dx = (ntX(d, frameCam.x) - planeX0 + 512) % 512;
    if (dx === 0) {
      const { n: miss, all } = misses(d, frameCam.x);
      shown = all > 0 && miss * 2 < all ? 1 : 0;
      // Our walks' frames against the side area's map, tile by tile (STATUS §11).
      if (t > total && shown) {
        const c = walkCheck.get(id) ?? { frames: 0, tiles: 0, apart: 0 };
        (c.frames++, (c.tiles += all), (c.apart += miss));
        walkCheck.set(id, c);
      }
    }
  }
  states[b + 1] = shown;
  put16(b, 2, frameCam.x), put16(b, 4, 0), put16(b, MAP, frameCam.x), put16(b, MAP + 2, 0);
  if (!shown) {
    lastPt = null;
  } else {
    shownFrames++;
    shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
    const r = m.ram;
    // The hero's sprites span x + 0…32 and y $91 + 1…48 (src/experiments/hero-box.ts): his middle.
    const pt: [number, number, number] = [((r[0x84] << 8) | r[0x77]) + 16, r[0x91] + 1 + 24 - FIELD_TOP, t];
    if (!trails.has(n)) trails.set(n, []);
    const segs = trails.get(n)!;
    if (!lastPt || n !== lastN || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segs.push([]);
    segs[segs.length - 1].push(pt);
    lastPt = pt;
    lastN = n;
  }
  if (t % 5000 === 0) console.log(`frame ${t}`);
}
for (let f = 0; f <= total; f++) {
  packFrame(f, f);
  // The machine after frame f: a walk goes on from its pre frame.
  if (detours.some((d) => d.pre === f)) pres.set(f, saveState(m));
}
for (const d of detours) {
  loadState(m, pres.get(d.pre)!);
  run.frame = d.pre;
  run.pads.splice(0, run.pads.length, ...tasPads.slice(0, d.from + 1), ...d.pads);
  lastPt = null;
  for (let f = d.pre + 1; f <= d.end; f++) packFrame(f, d.at + f - d.pre - 1, d.map);
  console.log(`${d.map}: our walk, frames ${d.pre + 1}-${d.end} → take ${d.at}-${d.at + d.end - d.pre - 1}`);
}
for (const [id, c] of walkCheck) console.log(`${id}: ${c.frames} frames shown, ${c.apart} of ${c.tiles} tiles apart from the map`);

const out: number[] = [];
const u16 = (v: number) => out.push(v & 255, (v >> 8) & 255);
for (const ch of 'RCTK') out.push(ch.charCodeAt(0));
out.push((count - 1) & 255, ((count - 1) >> 8) & 255, ((count - 1) >> 16) & 255, 0);
u16(SIZE);
const prev = new Uint8Array(SIZE);
for (let f = 0; f < count; f++) {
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
for (const [n, segs] of trails) levels[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: "dragonxyk's TAS (TASVideos 1178M, fceux/dragonxyk-robocop-3.fm2), replayed on the headless NES in step with FCEUX", levels }) + '\n',
);
console.log(`sound writes: ${ownerCount[1]} music, ${ownerCount[2]} effects, ${ownerCount[0]} both`);
console.log(`${total} frames, ${shownFrames} with the field shown; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   level ${n}: ${k} frames shown`);
