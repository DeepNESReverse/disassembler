/**
 * Baxter's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX, STATUS §3).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts; 0 off a map)   1 shown: 1 while the field (lines 48-239) is the map
 *   at the place below   2-3 x, 4-5 y: where the field's top-left lies on the scene's map, int16
 *   6 PPUCTRL  7 PPUMASK (line 140)   8-9 the field's nametable x (0-511), 10-11 its nametable y
 *   (0-479) at line 0, from line 140's scroll   12 the number of CHR bank runs   13 the field's
 *   first line (the lines above it are drawn before the field's IRQ: on the street lines 48-58 have
 *   another scroll and blank banks, black under the status bar; the page leaves them out)   16-87 the runs:
 *   9 bytes each, the first line and the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y (int16)
 *   on the page's level (the same: a scene is one map)   96-351 the sprite memory   352-383 the
 *   palette   384-4479 the four nametables (mirroring applied)   4480-4510 the field's scroll by
 *   lines: a count and up to 6 runs (first line, x u16, y at line 0 u16)
 * and the frame's sound-chip writes with their owner: $40 the music's, $80 an effect's (STATUS §7).
 *
 * The place: x is the camera `$B4:$B1` made to agree with line 140's scroll (the frame is drawn with
 * the scroll of the frame before), y the map y of line 48: the street's vertical camera 192 × `$82` +
 * `$81` made to agree with line 140's row of the field (mod 192, check.ts). Shown: the frame's tiles
 * agree with the map there on more than half of the field.
 *
 * Out: out/levels/take.bin.gz — "T2TK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * - $4000 | owner, u8 value). And out/levels/tas.json, the hero's path per page level: segments of
 * [x, y, frame] (his screen x `$047E` and the y of his feet on the ground `$04A2`, STATUS §6), cut
 * where it jumps.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { TOP, scene, tileAt, type Scene } from './level.ts';
import { LEVELS, pageOf } from './maps.ts';
import { BANKS, FIELD, FIELD_TOP, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
// The sound's owners (STATUS §7): the driver steps six slots, the one at work in `$EE`, each playing
// the sound numbered `$010A` + slot — $60 and up a song, below it an effect. A write is its slot's
// sound's: $40 the music's, $80 an effect's, 0 (both) when the slot's sound has ended.
let pc = 0;
const ownerCount = new Map<number, number>();
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const owner = () => {
  const o = m.prgOffset(pc);
  if (!((o >= 0x30000 && o < 0x32000) || (o >= 0x34000 && o < 0x36000))) return 0;
  const sound = m.ram[0x10a + m.ram[0xee]];
  return sound >= 0x60 ? 0x40 : sound ? 0x80 : 0;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const o = owner();
  writes.push((a - 0x4000) | o, v);
  ownerCount.set(o, (ownerCount.get(o) ?? 0) + 1);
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

/** The field's scroll runs: where line l's nametable x or (y − l) changes. */
function bands() {
  const fy = (y: number, l: number) => (((y - l) % 480) + 480) % 480;
  let n = 0;
  for (let l = FIELD_TOP; l < FIELD_TOP + FIELD; l++) {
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

const rel = (l: number) => {
  const y = m.lineY[l] % 240;
  return y < TOP ? -1 : y - TOP;
};
/** The field's first line: from line 140 up while the lines keep its scroll (check.ts' field). */
function fieldTop(): number {
  const fx = m.lineX[140];
  const r = rel(140);
  const same = (l: number) => m.lineX[l] === fx && rel(l) >= 0 && (((rel(l) - r - (l - 140)) % 192) + 192) % 192 === 0;
  let a = 140;
  while (a > FIELD_TOP && same(a - 1)) a--;
  return a;
}
/** How many of the field's tiles (every other one) are the map's with line 140 at map (x, y). */
function matching(sc: Scene, x: number, y: number): number {
  let ok = 0;
  let all = 0;
  for (let sy = FIELD_TOP + 12; sy < FIELD_TOP + FIELD - 4; sy += 16) {
    if (m.lineX[sy] !== m.lineX[140]) continue;
    for (let sx = 4; sx < 256; sx += 16) {
      const t = tileAt(sc, (x + sx) >> 3, (y + sy - 140) >> 3);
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

const scenes = new Map<number, Scene>();
const total = run.pads.length;
// The pack is written as it goes: the state's changes since the frame before, then the writes.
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
let rawSize = 0;
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
let lastPt: [number, number, number] | null = null;
let lastN = 0;
let shownFrames = 0;
const put16 = (i: number, v: number) => ((cur[i] = v & 255), (cur[i + 1] = (v >> 8) & 255));
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const sc = r[0x42];
  const n = f > 280 ? pageOf(sc) : 0;
  state[0] = n;
  state[12] = runs;
  const planeX = m.lineX[140];
  const planeY = (((m.lineY[140] - 140) % 480) + 480) % 480;
  (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
  bands();
  state[13] = rel(140) >= 0 ? fieldTop() : FIELD_TOP;
  cur.set(state);
  let shown = 0;
  let at = { x: 0, y: 0 };
  if (n && state[7] & 0x08 && rel(140) >= 0) {
    if (!scenes.has(sc)) scenes.set(sc, scene(sc));
    const l = scenes.get(sc)!;
    const cam = (r[0xb4] << 8) | r[0xb1];
    const x = cam + ((((planeX - cam) % 512) + 768) % 512) - 256;
    const v = r[0x82] * 192 + r[0x81];
    const y140 = rel(140) + 192 * Math.round((v + 140 - TOP - rel(140)) / 192);
    if (matching(l, x, y140) > 0.5) {
      shown = 1;
      at = { x, y: y140 - (140 - FIELD_TOP) };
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
    shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
    const pt: [number, number, number] = [at.x + r[0x47e], at.y + r[0x4a2] - FIELD_TOP, f];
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
rawSize = raw.length;
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) paths[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: "Baxter's TAS (TASVideos 571M, fceux/baxter-teenage-mutant-ninja-turtles-2.fm2), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
console.log(`sound writes: ${[...ownerCount].map(([o, k]) => `${o === 0x40 ? 'music' : o === 0x80 ? 'effects' : 'other'} ${k}`).join(', ')}`);
console.log(`${total} frames, ${shownFrames} with the field shown; ${(rawSize / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n} (${LEVELS[n - 1].label}): ${k} frames shown`);
