/**
 * The bot's run packed for the maps' page, from this NES's play of `fceux/bot-drain.fm2` (with BOSS_DRAIN=8, run.ts).
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/take-pack.ts [to]
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts; 0 off a map)   1 shown: 1 while the field (lines 0-191) is the map
 *   at the place below   2-3 x, 4-5 y: where the field's top-left lies on the page level's map, int16
 *   6 PPUCTRL  7 PPUMASK (line 100)   8-9 the field's nametable x (0-511), 10-11 its nametable y
 *   (0-479) at line 0, from line 100's scroll   12 the number of CHR bank runs, 16-87 the runs:
 *   9 bytes each, the first line and the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y again
 *   96-351 the sprite memory   352-383 the palette   384-4479 the four nametables (mirroring
 *   applied)   4480-4500 the field's scroll by lines: a count and up to 4 runs (first line, x u16,
 *   y at line 0 u16)
 * and the frame's sound-chip writes with their owner: $40 the music's, $80 an effect's (STATUS §7).
 *
 * The place: the page level's piece the frame's tiles agree with (maps.ts `pieceOf`), x the camera
 * `$C9/$CA` moved to agree with the scroll the field was drawn with, modulo 256. Shown: the frame's
 * tiles agree with the map there on more than half of the field.
 *
 * Out (streamed, the run is 318 500 frames): out/levels/take.bin.gz — "PNTK", u32 frames, u16 state
 * size, then per frame: u16 count, count × (u16 index, u8 value) changed since the frame before;
 * u16 writes, writes × (u8 register - $4000 | owner, u8 value). And out/levels/tas.json, the
 * Punisher's way per page level: segments of [x, y, frame] (his feet: the camera + `$032F`, the
 * field's bottom), cut where it jumps.
 */
import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { createGzip } from 'node:zlib';
import { Run } from './run.ts';
import { FIELD as ROWS_PX } from './level.ts';
import { pageAt, PAGES, tileOnPage } from './maps.ts';
import { BANKS, FIELD, FIELD_TOP, MAP, NT, OAM, PAL, SCROLL, SIZE } from './take-pack-layout.ts';

const to = Number(process.argv[2] ?? Infinity);
const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array; cpu: { x: number } };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
// The sound's owners (STATUS §7): the driver in PRG bank 9 at $A000 steps six slots, 0-3 the song's
// (`$AB53`), 4-5 the effects' (`$AB6A`), the slot in X while it writes the chip; the guns' samples
// (`$8AD7`) and the noise bursts (`$8B43`) are written outside it — effects.
const ownerCount = new Map<number, number>();
m.hooks.write = (a, v) => {
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const inDriver = m.pc >= 0xa000 && m.pc < 0xc000 && m.prgOffset(m.pc) >> 13 === 9;
  const owner = inDriver && nes.cpu.x < 4 ? 0x40 : 0x80;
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

/** The field's scroll runs (lines 0 to FIELD - 1). */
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

/** Tiles of page level `page` apart with the field's top-left at x, and how many were looked at. */
function misses(page: number, x: number): { n: number; all: number } {
  let n = 0;
  let all = 0;
  const yOff = m.lineY[0] % 240;
  for (let ty = 0; ty < ROWS_PX / 8; ty++) {
    const line = FIELD_TOP + ty * 8 - yOff;
    if (line < 0 || line + 7 >= FIELD) continue;
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx * 8 - x + 8 <= 256; tx++) {
      const want = tileOnPage(page, tx, ty);
      if (!want) continue;
      all++;
      const p = shownAt(tx * 8 - x, line);
      const q = shownAt(tx * 8 - x + 7, line + 7);
      if (p.tile !== want.tile || p.palette !== want.palette || q.tile !== want.tile || q.palette !== want.palette) n++;
    }
  }
  return { n, all };
}

mkdirSync('out/levels', { recursive: true });
const total = Math.min(to, run.pads.length);
const gz = createGzip({ level: 9 });
const file = createWriteStream('out/levels/take.bin.gz');
gz.pipe(file);
const head = Buffer.alloc(10);
head.write('PNTK', 0, 'latin1');
head.writeUInt32LE(total, 4);
head.writeUInt16LE(SIZE, 8);
gz.write(head);

const prev = new Uint8Array(SIZE);
const shownCount = new Map<number, number>();
const trails = new Map<number, [number, number, number][][]>();
let lastPt: [number, number, number] | null = null;
let lastN = 0;
let shownFrames = 0;
const put16 = (i: number, v: number) => ((state[i] = v & 255), (state[i + 1] = (v >> 8) & 255));
let pending: Buffer[] = [];
let pendingBytes = 0;
const flush = async () => {
  if (!pending.length) return;
  const ok = gz.write(Buffer.concat(pending));
  pending = [];
  pendingBytes = 0;
  if (!ok) await new Promise((r) => gz.once('drain', r));
};
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const n = pageAt(f, r);
  state[0] = n;
  state[12] = runs;
  const planeX = m.lineX[100];
  const planeY = (((m.lineY[100] - 100) % 480) + 480) % 480;
  (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
  bands();
  let shown = 0;
  let at = { x: 0, y: 0 };
  if (n && state[7] & 0x08) {
    const cam = PAGES[n - 1].camera(r);
    const x = cam + ((((planeX - cam) % 256) + 256 + 128) % 256) - 128;
    const t = misses(n, x);
    if (t.all > 0 && t.n * 2 < t.all) {
      shown = 1;
      at = { x, y: 0 };
    }
  }
  state[1] = shown;
  put16(2, at.x), put16(4, at.y), put16(MAP, at.x), put16(MAP + 2, at.y);
  if (!shown) lastPt = null;
  else {
    shownFrames++;
    shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
    const pt: [number, number, number] = [at.x + r[0x32f], FIELD - 8, f];
    if (!trails.has(n)) trails.set(n, []);
    const segs = trails.get(n)!;
    if (!lastPt || n !== lastN || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24) segs.push([]);
    segs[segs.length - 1].push(pt);
    lastPt = pt;
    lastN = n;
  }
  const diff: number[] = [];
  for (let i = 0; i < SIZE; i++) if (state[i] !== prev[i]) diff.push(i);
  prev.set(state);
  const b = Buffer.alloc(4 + 3 * diff.length + writes.length);
  let o = 0;
  b.writeUInt16LE(diff.length, o), (o += 2);
  for (const i of diff) b.writeUInt16LE(i, o), (b[o + 2] = state[i]), (o += 3);
  b.writeUInt16LE(writes.length / 2, o), (o += 2);
  for (const v of writes) b[o++] = v;
  pending.push(b);
  pendingBytes += b.length;
  if (pendingBytes > 1 << 20) await flush();
  if (f % 20000 === 0) console.log(`frame ${f}`);
}
await flush();
await new Promise<void>((res) => {
  file.on('finish', () => res());
  gz.end();
});
const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) paths[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: 'The bot (src/bot.ts) with four Game Genie codes, fceux/bot-drain.fm2 (BOSS_DRAIN=8), played on the headless NES', levels: paths }) + '\n',
);
console.log(`sound writes: ${[...ownerCount].map(([o, k]) => `${o === 0x40 ? 'music' : 'effects'} ${k}`).join(', ')}`);
console.log(`${total} frames, ${shownFrames} with the field shown`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n} (${PAGES[n - 1].label}): ${k} frames shown`);
