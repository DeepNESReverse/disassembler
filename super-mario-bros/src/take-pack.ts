/**
 * The TAS packed for the maps' player (STATUS §12): the run in step with FCEUX (run.ts), and per
 * frame what the PPU drew it with, where it lies on its level's map, and what the sound chip was told.
 *
 * Picture — a state of STATE_SIZE bytes, sent as the cells changed since the frame before:
 *   0 the world shown (1-8: the page's maps are the worlds, each its four levels; the level is the
 *     one its area was loaded for; 0 none: the title, the world card, a frame with the background off)
 *   2-3 the screen's left edge on the level's map (x, px)   4-5 its top (y)
 *   6 PPUCTRL and 7 PPUMASK on line 120
 *   8 the first line drawn with the field's scroll (the status bar's split, ~31-32)
 *   9-10 the status bar's x in the 512-px nametable plane (line 16), 11-12 the field's (line 120)
 *   16-271 the sprite memory as drawn   272-303 the palette   304-2351 the two nametable pages.
 * The camera is the page `$071A` and x `$071C` as the frame starts (the picture is drawn with the
 * scroll the NMI before set), plus 1024 px for each castle loop since the area loaded (`$C08C`); the
 * area is the one `$9C22` loaded last; its piece on the map (maps.ts) is the level's piece of that
 * area, laid whole. out/levels/take-places.json keeps where each piece lay for this pack (the seams
 * move them later: src/play/places.js).
 *
 * Sound — every write to $4000-$4013/$4015/$4017 the frame made, in order, each with its owner: the
 * engine (`$F2D0`) runs the pulse 1, pulse 2 and noise effects (`$F41B $F57C $F667`) and then the
 * music (`$F694`); the pause jingle (`$F2EE-$F34A`) is an effect; `$4015 $4017 $4011` set around
 * them are both's.
 *
 * Out: out/levels/take.bin.gz — "SMTK", u32 frames, u16 STATE_SIZE, then a frame at a time:
 * u16 count, count × (u16 cell, u8 value); u16 count, count × (u8 register | owner, u8 value) with
 * the register $00-$17 and the owner $40 music, $80 effect, 0 both.
 * Also out/levels/tas.json: per world Mario's way, [map x, map y, frame] each time he moves (his
 * middle: `$6D:$86` + 8, `$CE` + 24 on the area's screen), broken where he jumps more than 24 px.
 *
 *   node --experimental-strip-types --no-warnings src/take-pack.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Run } from './run.ts';
import type { LevelMap, Piece } from './maps.ts';

export const STATE_SIZE = 2352;
const OAM = 16;
const PAL = 272;
const CIRAM = 304;

const maps: LevelMap[] = JSON.parse(readFileSync('out/levels/maps.json', 'utf8')).levels;
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as {
  scanline(l: number): void;
  vram: Uint8Array;
  bank(n: number): number;
  oam: Uint8Array;
  palette: Uint8Array;
};

let loaded = -1;
/** The level the area was loaded for: `$075C` turns to the next level while the last one's flag and
 * castle are still on screen (and 1-2's exit is 1-1's own area), so the level is taken at the load. */
let loadedLevel = 0;
let loops = 0;
let owner = 0;
m.hooks.exec = (p) => {
  if (p === 0x9c22) {
    loaded = m.ram[0x750] & 0x7f;
    loadedLevel = m.ram[0x75f] * 4 + m.ram[0x75c] + 1;
    loops = 0;
  }
  if (p === 0xc08c) loops++;
  if (p === 0xf41b || p === 0xf57c || p === 0xf667 || p === 0xf2ee) owner = 0x80;
  else if (p === 0xf694) owner = 0x40;
  else if (p === 0xf357 || p === 0xf2d0 || p === 0xf34b) owner = 0;
};
let writes: [number, number][] = [];
m.hooks.write = (a, v) => {
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const o = a === 0x4015 || a === 0x4017 || a === 0x4011 ? 0 : owner;
  writes.push([(a - 0x4000) | o, v]);
};

let at0 = { camera: 0, area: -1, inPlay: false, x: 0, y: 0, b5: 0 };
const state = new Uint8Array(STATE_SIZE);
ppu.scanline = ((scanline) => (line: number) => {
  if (line === 0) {
    at0 = {
      camera: m.ram[0x71a] * 256 + m.ram[0x71c] + loops * 1024,
      area: loaded,
      inPlay: m.ram[0x770] === 1 && m.ram[0x772] === 3,
      x: m.ram[0x6d] * 256 + m.ram[0x86] + loops * 1024,
      y: m.ram[0xce],
      b5: m.ram[0xb5],
    };
  }
  scanline(line);
  if (line === 239) {
    state.set(ppu.oam, OAM);
    state.set(ppu.palette.subarray(0, 32), PAL);
    for (let n = 0; n < 2; n++) state.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), CIRAM + n * 0x400);
  }
})(ppu.scanline.bind(ppu));

/** The piece of level `n` (1-32) showing area `area` at camera `cam`, on its world's map (the page's
 * maps are the 8 worlds): an area is one piece of its level, whole, but for the bonus rooms — one
 * screen each, from its page (`from`; 6-2 has two). */
function pieceOf(n: number, area: number, cam: number): Piece | null {
  const of = maps[(n - 1) >> 2]?.pieces.filter((p) => p.level === n && p.area === area) ?? [];
  return of.find((p) => cam >= p.from && cam < p.from + p.w) ?? of[0] ?? null;
}

const frames = run.pads.length - 1;
const prev = new Int16Array(STATE_SIZE).fill(-1);
const out: number[] = [];
const u16 = (v: number) => out.push(v & 255, (v >> 8) & 255);
for (const ch of 'SMTK') out.push(ch.charCodeAt(0));
out.push(frames & 255, (frames >> 8) & 255, (frames >> 16) & 255, frames >>> 24);
u16(STATE_SIZE);
const ways: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
const missed = new Map<string, number>();
const owners = [0, 0, 0];
/** Per world its first and last frame shown (the page's spans), per level (1-32) its first frame shown. */
const spanOf: Record<number, [number, number, number]> = {};
const levelStart: Record<number, number> = {};
for (let f = 1; f <= frames; f++) {
  writes = [];
  run.to(f);
  const n = loadedLevel;
  const piece = at0.inPlay && at0.area >= 0 ? pieceOf(n, at0.area, at0.camera) : null;
  if (at0.inPlay && !piece) missed.set(`${n}:$${at0.area.toString(16)}`, (missed.get(`${n}:$${at0.area.toString(16)}`) ?? 0) + 1);
  const mapX = piece ? piece.x + at0.camera - piece.from : 0;
  const mapY = piece ? piece.y : 0;
  // A frame with the background off (the first of an area, a pipe's black) is not laid on the map.
  const world = ((n - 1) >> 2) + 1;
  state[0] = piece && m.lineMask[120] & 0x08 ? world : 0;
  if (state[0]) {
    (spanOf[world] ??= [world, f, f])[2] = f;
    levelStart[n] ??= f;
  }
  state[2] = mapX & 255;
  state[3] = (mapX >> 8) & 255;
  state[4] = mapY & 255;
  state[5] = (mapY >> 8) & 255;
  state[6] = m.lineCtrl[120];
  state[7] = m.lineMask[120];
  let split = 0;
  while (split < 239 && m.lineX[split] !== m.lineX[120]) split++;
  state[8] = split;
  state[9] = m.lineX[16] & 255;
  state[10] = m.lineX[16] >> 8;
  state[11] = m.lineX[120] & 255;
  state[12] = m.lineX[120] >> 8;
  if (piece && at0.b5 === 1) {
    const way = (ways[world] ??= { segments: [], frames: 0 });
    way.frames++;
    const p: [number, number, number] = [piece.x + at0.x - piece.from + 8, mapY + at0.y + 24, f];
    const seg = way.segments[way.segments.length - 1];
    const q = seg?.[seg.length - 1];
    if (!q || Math.abs(q[0] - p[0]) > 24 || Math.abs(q[1] - p[1]) > 24) way.segments.push([p]);
    else if (q[0] !== p[0] || q[1] !== p[1]) seg.push(p);
  }
  const diff: number[] = [];
  for (let i = 0; i < STATE_SIZE; i++) {
    if (prev[i] !== state[i]) {
      prev[i] = state[i];
      diff.push(i);
    }
  }
  u16(diff.length);
  for (const i of diff) {
    u16(i);
    out.push(state[i]);
  }
  u16(writes.length);
  for (const [a, v] of writes) {
    out.push(a, v);
    owners[a & 0x40 ? 0 : a & 0x80 ? 1 : 2]++;
  }
}
const raw = Uint8Array.from(out);
mkdirSync('out/levels', { recursive: true });
const gz = gzipSync(raw, { level: 9 });
writeFileSync('out/levels/take.bin.gz', gz);
writeFileSync('out/levels/tas.json', JSON.stringify({ levels: ways }));
// Where each piece lay for this pack: a piece moved since (the seams) takes its frames and path along.
const places: Record<string, [number, number, number, number, number]> = {};
for (const l of maps) for (const p of l.pieces) places[p.id] = [l.n, p.x, p.y, p.w, p.h];
writeFileSync('out/levels/take-places.json', JSON.stringify({ places }));
// The page's spans and the levels' marks on its slider, known before the run is loaded (player.js).
writeFileSync(
  'out/levels/run-marks.json',
  JSON.stringify({ spans: Object.values(spanOf).sort((p, q) => p[0] - q[0]), levels: levelStart }) + '\n',
);
console.log(
  `${frames} frames: ${(raw.length / 1e6).toFixed(1)} MB, gzip ${(gz.length / 1e6).toFixed(2)} MB; sound writes music ${owners[0]}, effects ${owners[1]}, both ${owners[2]}`,
);
console.log('in play with no piece:', Object.fromEntries(missed));
