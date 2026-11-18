/**
 * The decoded stages against the game, tile by tile, on frames of the bot's run (STATUS §6).
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/check.ts [step] [from] [to]
 *   EXAMPLES=1 : a few differing tiles per stage;  DUMP=1 : all of them
 *
 * The field is the screen lines drawn with line 100's scroll (above the status bar). For every world
 * tile wholly inside it, the tile the PPU shows there — its nametable cell, found through that
 * line's scroll (machine.ts lineX/lineY) — is compared with the decoded one: tile number and
 * palette. The map is the page level's (maps.ts `pageAt`: a stage by `$0120`, a boss room by its
 * frames); the camera `$C9/$CA` of the frame (0 in a boss room), searched within ±8 px when it does
 * not match at once. A frame where more than half the
 * tiles differ shows something else (a text screen, a fade) and is counted apart.
 */
import { Run } from './run.ts';
import { FIELD } from './level.ts';
import { PAGES, pageAt } from './maps.ts';

const args = process.argv.slice(2).map(Number);
const step = args[0] || 1;
const from = args[1] || 1;
const to = args[2] || Infinity;

const run = Run.at(from - 1);
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let pc = 0;
m.hooks.exec = (p) => {
  pc = p;
};
m.hooks.write = (a) => {
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = m.prgOffset(pc);
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 239) {
    for (let n = 0; n < 4; n++) {
      nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
      ntWriter.set(writer.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
    }
  }
};

/** The lines drawn with line 100's scroll, as [first, last] (the field). */
function field(): [number, number] {
  const fx = m.lineX[100];
  const fy = m.lineY[100] - 100;
  const same = (l: number) => m.lineX[l] === fx && (m.lineY[l] - l - fy) % 480 === 0;
  let a = 100;
  let b = 100;
  while (a > 0 && same(a - 1)) a--;
  while (b < 239 && same(b + 1)) b++;
  return [a, b];
}

function shown(sx: number, sy: number) {
  const px = (m.lineX[sy] + sx) & 511;
  const py = m.lineY[sy] % 480;
  const n = (px >> 8) | (py >= 240 ? 2 : 0);
  const col = (px & 255) >> 3;
  const row = (py % 240) >> 3;
  const tile = nt[n * 0x400 + row * 32 + col];
  const attr = nt[n * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
  const palette = (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
  return { tile, palette, by: ntWriter[n * 0x400 + row * 32 + col], attrBy: ntWriter[n * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)] };
}

/** Each world tile wholly in the field at camera x (the field's first line is world y 0). */
type MapLike = { width: number; tile(tx: number, ty: number): { tile: number; palette: number } | null };
function visit(s: MapLike, x: number, [top, bottom]: [number, number], each: (tx: number, ty: number, sx: number, sy: number) => void) {
  for (let ty = 0; ty < FIELD / 8; ty++) {
    const sy = top + ty * 8 - (m.lineY[top] % 240);
    if (sy < top || sy + 7 > bottom) continue;
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx < s.width / 8 && tx * 8 - x + 8 <= 256; tx++) if (s.tile(tx, ty)) each(tx, ty, tx * 8 - x, sy);
  }
}

function count(s: MapLike, x: number, f: [number, number]) {
  let n = 0;
  let all = 0;
  visit(s, x, f, (tx, ty, sx, sy) => {
    all++;
    const want = s.tile(tx, ty)!;
    const got = shown(sx + 4, sy + 4);
    if (got.tile !== want.tile || got.palette !== want.palette) n++;
  });
  return { n, all };
}

const DUMP = !!process.env.DUMP;
type Stats = { frames: number; tiles: number; bad: number; badFrames: number; shifted: number; other: number; kinds: Map<string, number>; shifts: Map<number, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<number, Stats>();
const end = Math.min(to, run.pads.length - 1);
for (let f = from; f <= end; f += step) {
  run.to(f);
  const n = pageAt(f, m.ram);
  if (!n) continue;
  const s = PAGES[n - 1];
  if ((m.lineMask[100] & 0x08) === 0) continue;
  const fl = field();
  if (fl[1] - fl[0] < 64) continue;
  let st = stats.get(n);
  if (!st) stats.set(n, (st = { frames: 0, tiles: 0, bad: 0, badFrames: 0, shifted: 0, other: 0, kinds: new Map(), shifts: new Map(), spots: new Map(), examples: [] }));
  st.frames++;
  const base = s.camera(m.ram);
  let at = { x: base, ...count(s, base, fl) };
  if (at.n > 0) {
    for (let dx = -8; dx <= 8 && at.n > 0; dx++) {
      const c = count(s, base + dx, fl);
      if (c.n < at.n) at = { x: base + dx, ...c };
    }
    if (at.n * 2 > at.all) {
      st.other++;
      continue;
    }
    if (at.n === 0) {
      st.shifted++;
      st.shifts.set(at.x - base, (st.shifts.get(at.x - base) ?? 0) + 1);
      continue;
    }
  }
  let badHere = 0;
  visit(s, at.x, fl, (tx, ty, sx, sy) => {
    st!.tiles++;
    const want = s.tile(tx, ty)!;
    const got = shown(sx + 4, sy + 4);
    if (got.tile === want.tile && got.palette === want.palette) return;
    st!.bad++;
    badHere++;
    const edge = sx < 8 || sx >= 240;
    const what = got.tile !== want.tile ? `tile by ${got.by.toString(16)}` : `palette by ${got.attrBy.toString(16)}`;
    const kind = `${edge ? 'edge' : 'inside'} ${what}`;
    st!.kinds.set(kind, (st!.kinds.get(kind) ?? 0) + 1);
    const k = `${tx},${ty}`;
    st!.spots.set(k, (st!.spots.get(k) ?? 0) + 1);
    const line = `f${f} (${tx},${ty}) screen ${sx},${sy} cam ${at.x} shows ${got.tile.toString(16)}/${got.palette} map ${want.tile.toString(16)}/${want.palette}`;
    if (DUMP) console.log(line);
    else if (st!.examples.length < 6) st!.examples.push(line);
  });
  if (badHere) st.badFrames++;
}
for (const [n, s] of [...stats].sort((p, q) => p[0] - q[0])) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, c]) => `${k}×${c}`).join(' ');
  const sh = [...s.shifts].sort((p, q) => q[1] - p[1]).slice(0, 6).map(([k, c]) => `${k}×${c}`).join(' ');
  console.log(`page ${n} (${PAGES[n - 1].label}): ${s.frames} frames, ${s.other} showing something else; ${s.shifted} exact only shifted (${sh}); ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  for (const [k, c] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${c} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
