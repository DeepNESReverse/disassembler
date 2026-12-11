/**
 * Aglar's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX, STATUS §3).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts; 0 off a map)   1 shown: 1 while the frame is the map at the place
 *   below   2-3 x, 4-5 y: where the frame's top-left lies on the zone's map, int16   6 PPUCTRL
 *   7 PPUMASK (line 140)   8-9 the nametable x (0-511), 10-11 y (0-479) at line 0, from line 140's
 *   scroll   12 the number of CHR bank runs   13 the field's first line (0)   16-87 the runs: 9 bytes
 *   each, the first line and the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y (int16) on the
 *   page's level   92-95 x, y (int16) on the joined map (src/compose.ts)   96-351 the sprite memory   352-383 the palette   384-4479 the four nametables
 *   (mirroring applied)   4480-4510 the scroll by lines: a count and up to 6 runs (first line,
 *   x u16, y at line 0 u16)
 * and the frame's sound-chip writes (owner 0: music and effects are not told apart yet, STATUS debt).
 *
 * The place: the camera (src/camera.ts). Shown: the zone is in play (level.ts inPlay), its start has
 * loaded its palette (`$E0F8`), rendering is on and the frame's tiles agree with the map there on
 * more than half of the screen.
 *
 * Out: out/levels/take.bin.gz — "T2TK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * - $4000 | owner, u8 value). And out/levels/tas.json, Chip's path per page level: segments of
 * [x, y, frame] (`$0500:$04F0` across the zone's grid, `$0520` × 240 + `$0510` down it, STATUS §6),
 * cut where it jumps; and out/levels/tas-joined.json, the same path on the joined maps.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { inPlay, tileAt, zone, ZONES, type Zone } from './level.ts';
import { cameraOf } from './camera.ts';
import { LEVELS, pageOf } from './maps.ts';
import { BANKS, JOINED, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE } from './take-pack-layout.ts';
import { joined, joinedPlace } from './compose.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number; palette: Uint8Array; ctrl: number; mask: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };

const state = new Uint8Array(SIZE);
const writes: number[] = [];
let ready = -1;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  if (p === 0xe0f8) ready = m.ram[0x31];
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

/** How many of the screen's tiles (every other one) are the map's with the frame at map (x, y). */
function matching(zn: Zone, x: number, y: number): number {
  let ok = 0;
  let all = 0;
  for (let sy = 4; sy < 236; sy += 16) {
    for (let sx = 4; sx < 256; sx += 16) {
      const t = tileAt(zn, (x + sx) >> 3, (y + sy) >> 3);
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

const zones = Array.from({ length: ZONES }, (_, z) => zone(z));
const places = zones.map((zn) => joinedPlace(joined(zn.z), zn));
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
let lastJ: [number, number, number] | null = null;
const trailsJ = new Map<number, [number, number, number][][]>();
let lastN = 0;
let shownFrames = 0;
const put16 = (i: number, v: number) => ((cur[i] = v & 255), (cur[i + 1] = (v >> 8) & 255));
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const z = r[0x31];
  const play = z < ZONES && inPlay(r) && ready === z;
  const n = play ? pageOf(z) : 0;
  state[0] = n;
  state[12] = runs;
  const planeX = m.lineX[140];
  const planeY = (((m.lineY[140] - 140) % 480) + 480) % 480;
  (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
  bands();
  state[13] = 0;
  cur.set(state);
  let shown = 0;
  let at = { x: 0, y: 0 };
  if (n && state[7] & 0x08) {
    const cam = cameraOf(m, zones[z]);
    if (cam && matching(zones[z], cam.x, cam.y) > 0.5) {
      shown = 1;
      at = cam;
    }
  }
  cur[1] = shown;
  put16(2, at.x), put16(4, at.y), put16(MAP, at.x), put16(MAP + 2, at.y);
  // On the joined map: moved with the room under the frame's middle.
  const [jx, jy] = shown ? places[z](at.x + 128, at.y + 120) : [128, 120];
  put16(JOINED, jx - 128), put16(JOINED + 2, jy - 120);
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
    const pt: [number, number, number] = [(r[0x500] << 8) | r[0x4f0], r[0x520] * 240 + r[0x510], f];
    if (!trails.has(n)) trails.set(n, []);
    const segs = trails.get(n)!;
    if (!lastPt || n !== lastN || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segs.push([]);
    segs[segs.length - 1].push(pt);
    // The joined map's: each point moved with the room of the screen it lies in.
    const [px, py] = places[z](pt[0], pt[1] - 8);
    const jp: [number, number, number] = [px, py + 8, f];
    if (!trailsJ.has(n)) trailsJ.set(n, []);
    const segsJ = trailsJ.get(n)!;
    if (!lastJ || n !== lastN || f - lastJ[2] > 2 || Math.abs(jp[0] - lastJ[0]) > 24 || Math.abs(jp[1] - lastJ[1]) > 24) segsJ.push([]);
    segsJ[segsJ.length - 1].push(jp);
    lastJ = jp;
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
  JSON.stringify({ source: "Aglar's TAS (TASVideos 1816M, fceux/aglar-chipndalerescuerangers-1p.fm2), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
const pathsJ: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trailsJ) pathsJ[n] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas-joined.json',
  JSON.stringify({ source: "Aglar's TAS on the joined maps (src/compose.ts)", levels: pathsJ }) + '\n',
);
console.log(`${total} frames, ${shownFrames} shown on the maps; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n} (${LEVELS[n - 1].label}): ${k} frames shown`);
