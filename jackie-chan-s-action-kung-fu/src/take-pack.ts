/**
 * DreamYao's TAS packed for the maps' page, from this NES's replay of it (in step with FCEUX, STATUS §3).
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 *
 * Per movie frame f, the state the page draws the game's frame from (layout: take-pack-layout.ts):
 *   0 the page level (maps.ts; 0 off a map)   1 shown: 1 while the frame is the map at the place
 *   below   2-3 x, 4-5 y: where the field's top-left (line 0) lies on the page level, int16
 *   6 PPUCTRL   7 PPUMASK (line 140)   8-9 the nametable x (0-511), 10-11 y (0-479) at line 0, from
 *   line 140's scroll   12 the number of CHR bank runs   13 the field's first line (0)   16-87 the
 *   runs: 9 bytes each, the first line and the 1 KB CHR bank in each slot $0000-$1FFF   88-91 x, y
 *   (int16) on the page's level   96-351 the sprite memory   352-383 the palette   384-4479 the four
 *   nametables (mirroring applied)   4480-4510 the scroll by lines: a count and up to 6 runs (first
 *   line, x u16, y at line 0 u16)
 * and the frame's sound-chip writes (owner 0: music and effects are not told apart yet, STATUS debt).
 *
 * The place: the piece on screen (`pieceOf`, as visits.ts tells it) where maps.ts glued it, and line
 * 0's world place in it: horizontal, the camera `$7A:$5F` moved to the scroll line 0 was drawn with, and the nametable
 * row; vertical, the camera `$7B:$63` of the frame before (STATUS §5). Shown: rendering on and the
 * frame's tiles agree with the map there on more than half of the field.
 *
 * Out: out/levels/take.bin.gz — "T2TK", u32 frames, u16 state size, then per frame: u16 count,
 * count × (u16 index, u8 value) changed since the frame before; u16 writes, writes × (u8 register
 * - $4000 | owner, u8 value). out/levels/tas.json, Jackie's path per page level: segments of
 * [x, y, frame] (object slot 0: screen x `$0610`, y `$0620`, + the field's place), cut where it
 * jumps. out/levels/seen.json: per piece, the 32-px blocks the camera's field covered (`#`) or not.
 * out/levels/chr-columns.json: per piece, per 32-px column (row), the background banks R0,R1 and
 * the 16 background colours the game drew it with most (render.ts draws the maps with them). out/levels/take-places.json: from
 * which frame the field lies on which map, and where each map stood when packed (a seam moved on the
 * page after moves the frame and the path along at once: src/play/player.js, server.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { ARENA_UNTIL, arenaTop, ARENAS, decodeMap, ENDING_FRAMES, entryOfArea, header, pieces, SECTION_AREAS, verticalTop, type MapData, type Piece as LevelPiece } from './level.ts';
import { knownId, LEVELS, placeOf, size } from './maps.ts';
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

/**
 * How many of the field's tiles (every other one) are the map's with line 0 at world (x, y), on the
 * field's lines above `bottom` (a vertical piece: the top half; area $0A's climb has the rising lava
 * drawn over its lower rows, `$B6D4-$B6E9`).
 */
function matching(zn: MapData, x: number, y: number, bottom = 192): number {
  let ok = 0;
  let all = 0;
  for (let sy = 4; sy < bottom; sy += 16) {
    for (let sx = 4; sx < 256; sx += 16) {
      const tx = (x + sx) >> 3, ty = (y + sy) >> 3;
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
/**
 * A horizontal piece's world y of the field's line 0: the nametable's y (0-239), or that less 240
 * when the game shakes the screen up a few lines (area $0A part 2's quakes scroll to y 237-239: taken
 * as 237 the field lay below the map, no tile matched and 0:23-0:33 of stage 2 were dark) — whichever
 * is nearer the piece's own range of camera heights (0 to its height less the field's 192).
 */
const fieldY = (lineY0: number, h: number) => {
  const y = lineY0 % 240, top = Math.max(0, h - 192);
  const off = (v: number) => (v < 0 ? -v : v > top ? v - top : 0);
  return off(y - 240) < off(y) ? y - 240 : y;
};

const all = pieces();
const h2 = (n: number) => n.toString(16).padStart(2, '0');
/**
 * The piece on screen, as src/experiments/visits.ts tells it (the page's gluing is made from that):
 * the area `$C5` whose header the loader's pointer `$75/$76` holds, in play (`$71` = 2), and its
 * section `$0732` (an id past the area's list is its last section's: maps.ts `knownId`).
 */
function pieceOf(r: Uint8Array): LevelPiece | null {
  if (r[0x71] !== 2) return null;
  const c5 = r[0xc5];
  const e = entryOfArea(c5);
  const h = header(e);
  if (h.at < 0x8000 || (r[0x75] | (r[0x76] << 8)) !== h.at) return null;
  const k = SECTION_AREAS.has(c5) ? r[0x732] : 0;
  const id = knownId(`${h2(e)}${k ? `-${k}` : ''}`);
  return all.find((p) => p.id === id) ?? null;
}
const maps = new Map<string, MapData>();
const mapOf = (p: LevelPiece) => {
  if (!maps.has(p.id)) maps.set(p.id, decodeMap(p.h, p.h.lastPage + 1, p.h.vertical));
  return maps.get(p.id)!;
};

// The TAS, then the ending played on with no pad (level.ts ENDING_FRAMES): the fall, the garden, the credits.
const movieEnd = run.pads.length;
const total = movieEnd + ENDING_FRAMES;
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
const seen = new Map<string, Uint8Array>();
const chrSeen = new Map<string, Record<string, number>[]>();
const placeRuns: [number, string | null][] = [];
const placedAt: Record<string, [number, number, number]> = {};
let lastPid: string | null | undefined;
let lastPt: [number, number, number] | null = null;
let lastAt = { x: 0, y: 0 };
let lastN = 0;
/** Per page level, its first and last frame on the page (the page's spans: player.js). */
const spanOf: Record<number, [number, number, number]> = {};
let shownFrames = 0;

const put16 = (i: number, v: number) => ((cur[i] = v & 255), (cur[i + 1] = (v >> 8) & 255));
for (let f = 0; f <= total; f++) {
  writes.length = 0;
  if (f > 0) run.to(f);
  const r = m.ram;
  const piece = pieceOf(r);
  const id = piece ? piece.id : null;
  const place = id ? placeOf(id) : null;
  const n = place ? place.n : 0;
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
  let w = { x: 0, y: 0 };
  if (piece && place && state[7] & 0x08) {
    const camX = ((r[0x7a] << 24) >> 16) + r[0x5f];
    w = piece.h.vertical ? { x: 0, y: verticalTop(r, m.lineY[0]) } : { x: camX + near(m.lineX[0] - camX, 256), y: fieldY(m.lineY[0], size(piece.h).h) };
    // A horizontal piece the field does not match where the camera says: the camera's other readings
    // — a page over or under (area 09's boss shakes it, `$5F` 1 → 253 with no borrow from `$7A`: the
    // frame went dark every 4th frame), the screen shaken up — the best of them if it matches.
    const bottom = piece.h.vertical ? 100 : 192;
    if (!piece.h.vertical && matching(mapOf(piece), w.x, w.y, bottom) <= 0.5) {
      let best = { s: 0, x: w.x, y: w.y };
      for (const dx of [-256, 256, -512, 512])
        for (const y of [w.y, w.y - 240, w.y + 240]) {
          const s = matching(mapOf(piece), w.x + dx, y, bottom);
          if (s > best.s) best = { s, x: w.x + dx, y };
        }
      if (best.s > 0.5) w = { x: best.x, y: best.y };
    }
    // An arena (level.ts ARENAS: area $16 part 2, the boss; area $20, the last boss): its one place all the time, the fight
    // and the statue sinking after it (the camera counting that scroll had the frame ride a lift up
    // the arena's empty top page). The statue is the boss, drawn moving: the map's matches it little
    // (0.57), so the place is taken as it is.
    const bossScreen = ARENAS.has(piece.id) && f <= (ARENA_UNTIL[piece.id] ?? Infinity);
    if (bossScreen) w = { x: 0, y: arenaTop(piece.id, piece.h) };
    if (bossScreen || matching(mapOf(piece), w.x, w.y, bottom) > 0.5) {
      shown = 1;
      at = { x: place.piece.x + w.x, y: place.piece.y + w.y };
      const { w: pw, h: ph } = size(piece.h);
      const bw = pw >> 5;
      if (!seen.has(id!)) seen.set(id!, new Uint8Array(bw * (ph >> 5)));
      const g = seen.get(id!)!;
      for (let by = Math.max(0, w.y >> 5); by <= Math.min((ph >> 5) - 1, (w.y + 191) >> 5); by++)
        for (let bx = Math.max(0, w.x >> 5); bx <= Math.min(bw - 1, (w.x + 255) >> 5); bx++) g[by * bw + bx] = 1;
      // The background banks the game draws this stretch with: R0/R1's shadows `$07E0/$07E1`
      // (switched midway by `$C7`: `$9F3D`, STATUS §4), and its background palette (the PPU's 16
      // entries; area 2's end turns the snow's white and red to green), counted per 32-px column
      // (a vertical piece: per row) the field covers.
      const key = [r[0x7e0], r[0x7e1], ...state.subarray(PAL, PAL + 16)].join(',');
      if (!chrSeen.has(id!)) chrSeen.set(id!, []);
      const cs = chrSeen.get(id!)!;
      const [lo, hi] = piece.h.vertical ? [w.y >> 5, (w.y + 191) >> 5] : [w.x >> 5, (w.x + 255) >> 5];
      for (let k = Math.max(0, lo); k <= hi; k++) {
        cs[k] ??= {};
        cs[k][key] = (cs[k][key] ?? 0) + 1;
      }
    }
  }
  cur[1] = shown;
  // The ending's frames off the maps (the credits) stay the last stage's, flagged 2, so the page
  // plays them on that stage (at the field's last place) rather than skipping them as a card.
  if (!shown && f > movieEnd && lastN) (cur[0] = lastN), (cur[1] = 2);
  if (f > 0 && cur[0] && cur[1]) {
    spanOf[cur[0]] ??= [cur[0], f, f];
    spanOf[cur[0]][2] = f;
  }
  // The map the frame lies on, in runs of frames, and where that map stood when packed: the page
  // moves the frame and the path along with a map moved after (out/levels/take-places.json).
  const pid = shown && place ? place.piece.id : null;
  if (pid && !placedAt[pid]) placedAt[pid] = [place!.n, place!.piece.x, place!.piece.y];
  if (pid !== lastPid) placeRuns.push([f, pid]), (lastPid = pid);
  // Off the maps (a fade between areas, a story screen) the field keeps the last place it had on
  // them: the page draws the game's frame there, however it got to the frame (played or sought).
  if (shown) lastAt = at;
  else at = lastAt;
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
    const pt: [number, number, number] = [at.x + r[0x610], at.y + r[0x620], f];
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
for (const [k, segs] of trails) paths[k] = { segments: segs.filter((g) => g.length > 1), frames: shownCount.get(k) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({ source: "DreamYao's TAS (TASVideos 4632M, fceux/dreamyao-jackie-chan-s-action-kung-fu.fm2), replayed on the headless NES in step with FCEUX", levels: paths }) + '\n',
);
const seenOut: Record<string, string[]> = {};
for (const [id, g] of seen) {
  const p = all.find((q) => q.id === id)!;
  const bw = size(p.h).w >> 5;
  seenOut[id] = Array.from({ length: g.length / bw }, (_, by) => Array.from(g.subarray(by * bw, by * bw + bw), (v) => (v ? '#' : '.')).join(''));
}
writeFileSync('out/levels/seen.json', JSON.stringify(seenOut, null, 1) + '\n');
// Per piece, per 32-px column (row), the R0,R1 and the 16 background colours seen most there; null
// where the field never was.
const chrOut: Record<string, (number[] | null)[]> = {};
for (const [id, cs] of chrSeen)
  chrOut[id] = Array.from(cs, (c) => (c ? (Object.entries(c).sort((p, q) => q[1] - p[1])[0][0].split(',').map(Number) as number[]) : null));
writeFileSync('out/levels/chr-columns.json', JSON.stringify(chrOut) + '\n');
// `last`: the take's last frame, where the last run of places ends (the page's spans before the run loads).
writeFileSync('out/levels/take-places.json', JSON.stringify({ places: placedAt, runs: placeRuns, last: total, spans: Object.values(spanOf).sort((p, q) => p[1] - q[1]) }) + '\n');
console.log(`${total} frames, ${shownFrames} shown on the maps; ${(raw.length / 1e6).toFixed(1)} MB raw → out/levels/take.bin.gz`);
for (const [k, c] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${k} (${LEVELS[k - 1].label}): ${c} frames shown`);
