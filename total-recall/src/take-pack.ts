/**
 * MESHUGGAH's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX,
 * STATUS §3):
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame, the state the page draws the game's frame from (layout: take-pack-layout.ts): the
 * page level, shown, the field's place on the map, PPUCTRL and PPUMASK (line 140), the field's first
 * line, the field's scroll by lines, the sprite memory, the palette, the two nametables and the 8 KB
 * of CHR RAM (the game unpacks its tiles there: no ROM is needed to draw a frame); and the frame's
 * sound-chip writes (owner 0: music and effects are not told apart yet).
 *
 * The place: the field's first line (39, under the status bar's split) is the map's x the line's
 * plane x unrolled by the camera `$11:$10`, and its y the nametable's (row 0 is the map's top,
 * STATUS §4). Shown: an area of the page (maps.ts) after its set-up, the background on, and more
 * than half of the field's tiles the map's there.
 *
 * Out: out/levels/take.bin.gz — "TRTK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register −
 * $4000 | owner, u8 value). And out/levels/tas.json: the hero's way per page level — his x the
 * camera's + `$0270` × 2 + (`$02E0` & 1), his feet's line `$0250` × 2 + 39 (STATUS §6).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { blockAt, loadArea, tileOf, type Area } from './level.ts';
import { PAGE, pageOf } from './maps.ts';
import { CHR, LAST, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE, TOP } from './take-pack-layout.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; palette: Uint8Array; ctrl: number; mask: number; pattern(a: number): number; bank(n: number): number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  writes.push(a - 0x4000, v);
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
    state.set(ppu.vram.subarray(ppu.bank(1), ppu.bank(1) + 0x400), NT + 0x400);
    for (let i = 0; i < 0x2000; i++) state[CHR + i] = ppu.pattern(i);
  }
};
// The area's set-up: an area is drawn on its map only once its stream is in place.
let setUpArea = -1;
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc === 0xc8f7) setUpArea = m.ram[0xa6];
};

/** The field's scroll runs from its first line: where a line's nametable x or (y − line) changes. */
function bands(top: number) {
  const fy = (y: number, l: number) => (((y - l) % 240) + 240) % 240;
  let n = 0;
  for (let l = top; l <= LAST; l++) {
    const x = m.lineX[l] & 511;
    const y = fy(m.lineY[l] % 240, l);
    const b = SCROLL + 1 + 5 * (n - 1);
    if (n === 0 || state[b + 1] !== (x & 255) || state[b + 2] !== x >> 8 || state[b + 3] !== (y & 255) || state[b + 4] !== y >> 8) {
      if (n === RUNS) break;
      state.set([l, x & 255, x >> 8, y & 255, y >> 8], SCROLL + 1 + 5 * n++);
    }
  }
  state[SCROLL] = n;
}

const areas = new Map<number, Area>(PAGE.map(({ area }) => [area, loadArea(area)]));
/** The map's x of the field's line `line`: its plane x unrolled by the camera (a frame ahead). */
const mapX = (line: number) => {
  const cam = (m.ram[0x11] << 8) | m.ram[0x10];
  const plane = m.lineX[line] & 511;
  return plane + Math.round((cam - plane) / 512) * 512;
};
/** How many of the field's tiles (every other one) are the map's, the field at map (x, y) on line TOP. */
function matching(a: Area, x: number): number {
  let ok = 0, all = 0;
  for (let sy = TOP + 4; sy < 236; sy += 16) {
    const y = m.lineY[sy];
    if (y >= 208) continue;
    for (let sx = 4; sx < 256; sx += 16) {
      const b = blockAt(a, x + sx, y);
      if (b < 0) continue;
      const px = (m.lineX[sy] + sx) & 511;
      all++;
      const t = ppu.vram[ppu.bank(px >> 8) + (y >> 3) * 32 + ((px & 255) >> 3)];
      if (t === tileOf(b, (((x + sx) >> 3) & 1) | (((y >> 3) & 1) << 1))) ok++;
    }
  }
  return all ? ok / all : 0;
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
for (const ch of 'TRTK') push(ch.charCodeAt(0));
push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
u16(SIZE);
const prev = new Uint8Array(SIZE);
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
let lastPt: [number, number, number] | null = null;
let shownFrames = 0;
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const area = r[0xa6];
  const n = setUpArea === area ? pageOf(area) : 0;
  let shown = 0;
  let at = { x: 0, y: 0 };
  if (n && state[7] & 0x08) {
    const x = mapX(TOP);
    if (matching(areas.get(area)!, x) > 0.5) {
      shown = 1;
      at = { x, y: m.lineY[TOP] };
    }
  }
  state[0] = n;
  state[1] = shown;
  state[MAP] = at.x & 255;
  state[MAP + 1] = (at.x >> 8) & 255;
  state[MAP + 2] = at.y & 255;
  state[MAP + 3] = (at.y >> 8) & 255;
  state[8] = TOP;
  bands(TOP);
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (state[i] !== prev[i]) diff.push(i);
  prev.set(state);
  u16(diff.length);
  for (const i of diff) u16(i), push(state[i]);
  u16(writes.length / 2);
  for (const v of writes) push(v);
  if (f % 5000 === 0) console.log(`frame ${f}`);
  if (!shown) {
    lastPt = null;
    continue;
  }
  shownFrames++;
  shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
  // The hero: x on screen `$0270` × 2 + (`$02E0` & 1), feet on line `$0250` × 2 + 39.
  const sx = r[0x270] * 2 + (r[0x2e0] & 1), feet = r[0x250] * 2 + 39;
  const pt: [number, number, number] = [at.x + sx, at.y + feet - TOP, f];
  if (!trails.has(n)) trails.set(n, []);
  const segs = trails.get(n)!;
  if (!lastPt || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segs.push([]);
  segs[segs.length - 1].push(pt);
  lastPt = pt;
}
chunks.push(chunk.subarray(0, used));
const raw = Buffer.concat(chunks);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/take.bin.gz', gzipSync(raw, { level: 9 }));
const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) paths[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: "MESHUGGAH's TAS (TASVideos 2476M), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n'
);
console.log(`${total} frames, ${shownFrames} with the field shown; ${(raw.length / 1e6).toFixed(1)} MB raw -> out/levels/take.bin.gz`);
for (const [k, c] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   level ${k}: ${c} frames shown, ${paths[k]?.segments.length ?? 0} path segments`);
