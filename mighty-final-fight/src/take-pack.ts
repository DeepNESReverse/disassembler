/**
 * Xipo's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX, STATUS §3),
 * after Double Dragon III's take-pack.ts.
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (the round, maps.ts; 0 off a map)   1 shown: 1 while the frame is the map at the
 *   place below   2-3 x, 4-5 y: where the field's top-left (screen line 32) lies on the round's map,
 *   int16   6 PPUCTRL   7 PPUMASK (line 140)   8-11 line 140's plane x and y at line 0   12 the number
 *   of CHR bank runs   13 the field's first line (32)   16-87 the runs: 9 bytes each, the first line and
 *   the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y (int16) on the page's level   96-351 the
 *   sprite memory   352-383 the palette   384-4479 the four nametables (mirroring applied)   4480-4510
 *   the scroll by lines: a count and up to 6 runs (first line, x u16, y at line 0 u16)
 * and the frame's sound-chip writes (owner 0: music and effects are not told apart, STATUS debt).
 *
 * The place: the camera (camera.ts) on the part's piece of the round's map (maps.ts). Shown: camera.ts
 * `inField` (rendering on, the field's lines at their rows, the palette not all black, no round card).
 *
 * Out: out/levels/take.bin.gz — "T2TK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * − $4000 | owner, u8 value). And out/levels/tas.json, the hero's path per round: segments of
 * [x, y, frame] — x `$0380:$0360`, y the feet's screen line (the ground `$36` + 16) − 32 (STATUS §5) —
 * cut where it jumps. And out/levels/take-places.json: where each part lay on its round's map when
 * the run was packed ({ places: { <part id>: [round, x, y, w, h] } }): the workshop's page and server
 * move the frames and the path along with a part moved since (the seams, src/play/server.ts).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { cameraOf, inField, FIELD_TOP } from './camera.ts';
import { ROUND_MAPS, roundOf, type Piece } from './maps.ts';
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

/** The feet's screen line = the ground line `$36` + FEET (STATUS §5, `src/experiments/feet-fit.ts`). */
const FEET = 16;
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
const put16 = (i: number, v: number) => ((cur[i] = v & 255), (cur[i + 1] = (v >> 8) & 255));
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const part = r[0x67];
  const n = f >= 480 && part <= 14 ? roundOf(part).n : 0;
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
  let piece: Piece | undefined;
  if (n && inField(m)) {
    piece = maps[n - 1].pieces.find((p) => p.part === part)!;
    at = { x: piece.x + cameraOf(m), y: piece.y };
    shown = 1;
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
    const wx = r[0x360] | (r[0x380] << 8);
    const pt: [number, number, number] = [piece.x + wx, piece.y + r[0x36] + FEET - FIELD_TOP, f];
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
  JSON.stringify({ source: "Xipo's TAS (TASVideos 3538M, fceux/xipov3-mightyfinalfight.fm2), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
const places: Record<string, number[]> = {};
for (const l of maps) for (const p of l.pieces) places[p.id] = [l.n, p.x, p.y, p.w, p.h];
writeFileSync('out/levels/take-places.json', JSON.stringify({ places }) + '\n');
console.log(`${total} frames, ${shownFrames} shown on the maps; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n} (${ROUND_MAPS[n - 1].label}): ${k} frames shown`);
