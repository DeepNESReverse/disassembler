/**
 * Kirkq's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX cycle for
 * cycle, STATUS §3).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts; 0 off a map)   1 shown: 1 while the field (lines 0-206) is the map
 *   at the place below   2-3 x, 4-5 y: where the field's top-left lies on the level's map, int16
 *   6 PPUCTRL  7 PPUMASK (line 100)   8-9 the field's nametable x (0-511), 10-11 its nametable y
 *   (0-479) at line 0, from line 120's scroll   12 the number of CHR bank runs, 16-87 the runs:
 *   9 bytes each, the first line and the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y (int16)
 *   on the page's level (the same: a level is one map)   96-351 the sprite memory   352-383 the
 *   palette   384-4479 the four nametables (mirroring applied)   4480-4500 the field's scroll by
 *   lines: a count and up to 4 runs (first line, x u16, y at line 0 u16); the trucks and the train
 *   have three bands of their own scroll (STATUS §5)
 * and the frame's sound-chip writes with their owner: $40 the music's, $80 an effect's (STATUS §7).
 *
 * The place: x is the camera ($0203:$0202) moved to agree with the scroll the field was drawn with
 * (the NMI sets it before the game moves the camera), modulo 256: after a section change the
 * screens go to the other nametable (the cave's camera at 1 024 is the plane's 256); y is the drop of the section (level.ts) plus
 * the field's scroll, the section whose tiles agree best (the game starts a section on a frame
 * between the camera's two). Shown: the frame's tiles agree with the map there on more than half
 * of the field.
 *
 * Out: out/levels/take.bin.gz — "BDTK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * - $4000 | owner, u8 value). And out/levels/tas.json, the hero's path per page level: segments of
 * [x, y, frame] (the middle of his body: `$02A7:$02A6`, `$02A4` - 24 on the field, STATUS §4), cut
 * where it jumps.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { changesOf, level, mapOf, tileAt, type Level } from './level.ts';
import { LEVELS, pageOf } from './maps.ts';
import { BANKS, FIELD, FIELD_TOP, MAP, NT, OAM, PAL, SCROLL, SIZE } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
// The sound's owners (STATUS §7): the driver (PRG bank 0 at $8000) steps the four channels
// (`$81BD`-`$824E`); a channel an effect holds (`$060A`) is stepped by `$84B7` (`$8215`), the
// others by the song (`$8273`, `$85D0`). `$833A` starts an effect, `$88D8` gives a channel back to
// the song's sound; `$89D6` plays a voice sample through `$4011`. $40 the music's, $80 an effect's;
// 0 both's: the sweep reset of both pulses at an effect's start (`$837C`-`$8381`).
const OWNER_AT = new Map([
  [0x8014, 0], [0x811f, 0], [0x81b7, 0x40], [0x81bd, 0x40], [0x8246, 0x40], [0x8215, 0x80],
  [0x833a, 0x80], [0x837c, 0], [0x8384, 0x80], [0x8357, 0x80], [0x88d8, 0x40], [0x89d6, 0x80],
]);
let owner = 0;
const ownerCount = new Map<number, number>();
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  const o = OWNER_AT.get(p);
  if (o !== undefined && m.prgOffset(p) === p - 0x8000) owner = o;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  writes.push((a - 0x4000) | owner, v);
  ownerCount.set(owner, (ownerCount.get(owner) ?? 0) + 1);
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

/** Lines drawn with line 120's scroll: the band that goes with the camera. */
const withCamera = new Uint8Array(240);
function bands() {
  const fy = (y: number, l: number) => (((y - l) % 480) + 480) % 480;
  let runs = 0;
  for (let l = 0; l < FIELD; l++) {
    const x = m.lineX[l] & 511;
    const y = fy(m.lineY[l], l);
    const b = SCROLL + 1 + 5 * (runs - 1);
    if (runs === 0 || state[b + 1] !== (x & 255) || state[b + 2] !== x >> 8 || state[b + 3] !== (y & 255) || state[b + 4] !== y >> 8) {
      if (runs === 4) break;
      const c = SCROLL + 1 + 5 * runs++;
      state.set([l, x & 255, x >> 8, y & 255, y >> 8], c);
    }
  }
  state[SCROLL] = runs;
  for (let l = 0; l < 240; l++) withCamera[l] = +(m.lineX[l] === m.lineX[120] && fy(m.lineY[l], l) === fy(m.lineY[120], 120));
}

/** Tiles of the map apart with the field's top-left at (x, y), and how many were looked at. */
function misses(l: Level, x: number, y: number): { n: number; all: number } {
  let n = 0;
  let all = 0;
  for (let ty = Math.max(0, Math.ceil(y / 8)); ty < l.height / 8 && ty * 8 - y + 8 <= FIELD; ty++) {
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx < l.width / 8 && tx * 8 - x + 8 <= 256; tx++) {
      const want = tileAt(l, tx, ty);
      if (!want) continue;
      const line = FIELD_TOP + ty * 8 - y;
      if (!withCamera[line] || !withCamera[line + 7]) continue;
      all++;
      const p = shownAt(tx * 8 - x, line);
      const q = shownAt(tx * 8 - x + 7, line + 7);
      if (p.tile !== want.tile || p.palette !== want.palette || q.tile !== want.tile || q.palette !== want.palette) n++;
    }
  }
  return { n, all };
}

const levels = new Map<number, Level>();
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
  const r = m.ram;
  const lv = mapOf(r);
  const n = f > 280 ? pageOf(lv) : 0;
  state[0] = n;
  state[12] = runs;
  const planeX = m.lineX[120];
  const planeY = (((m.lineY[120] - 120) % 480) + 480) % 480;
  (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
  bands();
  const b = f * SIZE;
  states.set(state, b);
  sounds.push(writes.slice());
  let shown = 0;
  let at = { x: 0, y: 0 };
  if (n && state[7] & 0x08) {
    if (!levels.has(lv)) levels.set(lv, level(lv));
    const l = levels.get(lv)!;
    const cam = (r[0x203] << 8) | r[0x202];
    const x = cam + ((((planeX - cam) % 256) + 256 + 128) % 256) - 128;
    const sy = planeY >= 240 ? planeY - 480 : planeY;
    let drop = 0;
    let best = { n: 1, all: 1, y: 0 };
    for (const c of [{ down: 0 }, ...changesOf(lv)]) {
      drop += c.down;
      const t = misses(l, x, drop + sy);
      if (t.all > 0 && t.n * best.all < best.n * t.all) best = { ...t, y: drop + sy };
    }
    if (best.all > 0 && best.n * 2 < best.all) {
      shown = 1;
      at = { x, y: best.y };
    }
  }
  states[b + 1] = shown;
  put16(b, 2, at.x), put16(b, 4, at.y), put16(b, MAP, at.x), put16(b, MAP + 2, at.y);
  if (!shown) {
    lastPt = null;
  } else {
    shownFrames++;
    shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
    const cam = (r[0x203] << 8) | r[0x202];
    const pt: [number, number, number] = [at.x + ((r[0x2a7] << 8) | r[0x2a6]) - cam, at.y + r[0x2a4] - 24 - FIELD_TOP, f];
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
for (const ch of 'BDTK') out.push(ch.charCodeAt(0));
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
const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) paths[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: "Kirkq's TAS (TASVideos 1244M, fceux/kirkq-bad-dudes.fm2), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
console.log(`sound writes: ${[...ownerCount].map(([o, n]) => `${o === 0x40 ? 'music' : o === 0x80 ? 'effects' : 'both'} ${n}`).join(', ')}`);
console.log(`${total} frames, ${shownFrames} with the field shown; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n} (${LEVELS[n - 1].label}): ${k} frames shown`);
