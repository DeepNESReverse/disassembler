/**
 * The decoded maps against the game, tile by tile, on frames of the TAS (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step] [map hex …]
 *   PROBE=frame,… : the camera offset that fits those frames best, beside the RAM's camera
 *   EXAMPLES=1 : a few mismatches per map; DUMP=1 : all of them
 *
 * The field is the screen lines drawn with the scroll of line 120. For every world tile wholly
 * inside it, the tile the PPU shows there — its nametable cell, found through that line's scroll
 * (machine.ts lineX/lineY) — is compared with the decoded one, tile number and palette (two points
 * at the tile's corners, so a camera 1 px off fails). The camera is the RAM's
 * `$06D1:$06D0` (x) and `$06CF:$06CE` (y) as they are when the NMI writes the scroll (`$2005`),
 * plus the offset in `OFFSET` (PROBE finds it). The map is `$06CD` at the same moment.
 * A frame where more than half the tiles differ shows something else (a card, a fade) and is
 * counted apart; one that fits only a few px off is counted as shifted.
 */
import { Run } from './run.ts';
import { MAPS, mapData, tileAt, type MapData } from './level.ts';

const args = process.argv.slice(2);
const step = Number(args[0] || 1);
const wanted = new Set(args.length > 1 ? args.slice(1).map((s) => parseInt(s, 16)) : [...Array(MAPS).keys()]);
const OFFSET = { x: Number(process.env.DX ?? 0), y: Number(process.env.DY ?? 0) };

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let pc = 0;
m.hooks.exec = (p) => {
  pc = p;
};
let nmi = { x: 0, y: 0, map: -1 };
let cam = { x: 0, y: 0, map: -1 };
let scrolled = false;
// Signed: the junk's camera goes to x -1 ($FFFF) at its left end.
const now = () => ({ x: (((m.ram[0x6d1] << 8) | m.ram[0x6d0]) << 16) >> 16, y: (((m.ram[0x6cf] << 8) | m.ram[0x6ce]) << 16) >> 16, map: m.ram[0x6cd] });
m.hooks.write = (a) => {
  if (a === 0x2005 && !scrolled && m.nes.line >= 241) {
    scrolled = true;
    nmi = now();
  }
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = pc;
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 0) {
    cam = nmi;
    scrolled = false;
  }
  scanline(line);
  if (line === 239) {
    for (let n = 0; n < 4; n++) {
      nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
      ntWriter.set(writer.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
    }
  }
};

/** The lines drawn with line 120's scroll, as [first, last] (the field). */
function field(): [number, number] {
  const fx = m.lineX[120];
  const fy = m.lineY[120] - 120;
  const same = (l: number) => m.lineX[l] === fx && (((m.lineY[l] - l - fy) % 480) + 480) % 480 === 0;
  let a = 120;
  let b = 120;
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

/** Each world tile wholly in the field at camera (x, y): calls `each(tx, ty, sx, sy)`. */
function visit(d: MapData, x: number, y: number, [top, bottom]: [number, number], each: (tx: number, ty: number, sx: number, sy: number) => void) {
  for (let ty = Math.max(0, Math.ceil((y + top) / 8)); ty < d.height * 30 && ty * 8 - y + 7 <= bottom; ty++) {
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx < d.width * 32 && tx * 8 - x + 8 <= 256; tx++) each(tx, ty, tx * 8 - x, ty * 8 - y);
  }
}

/** The tile shown at a world tile's screen place: both near-corner points must agree. */
function shownAt(sx: number, sy: number) {
  const a = shown(sx, sy);
  const b = shown(sx + 7, sy + 7);
  return a.tile === b.tile && a.palette === b.palette ? a : { ...a, tile: -1 };
}

function count(d: MapData, x: number, y: number, f: [number, number]): number {
  let n = 0;
  visit(d, x, y, f, (tx, ty, sx, sy) => {
    const want = tileAt(d, tx, ty);
    const got = shownAt(sx, sy);
    if (got.tile !== want.tile || got.palette !== want.palette) n++;
  });
  return n;
}

const inPlay = () => (m.lineMask[120] & 0x08) !== 0 && cam.map >= 0 && cam.map < MAPS;

if (process.env.PROBE) {
  for (const f of process.env.PROBE.split(',').map(Number)) {
    run.to(f);
    const d = mapData(cam.map);
    const fl = field();
    let best = { n: Infinity, dx: 0, dy: 0 };
    for (let dy = -64; dy <= 64; dy++) for (let dx = -64; dx <= 64; dx++) {
      const n = count(d, cam.x + dx, cam.y + dy, fl);
      if (n < best.n) best = { n, dx, dy };
    }
    console.log(`f${f} map ${cam.map.toString(16)} cam ${cam.x},${cam.y} field ${fl.join('-')} best dx ${best.dx} dy ${best.dy}: ${best.n} differ (${count(d, cam.x, cam.y, fl)} at 0,0)`);
  }
  process.exit(0);
}

const DUMP = !!process.env.DUMP;
type Stat = { frames: number; tiles: number; bad: number; badFrames: number; shifted: number; other: number; kinds: Map<string, number>; shifts: Map<string, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<number, Stat>();
for (let f = 100; f < run.pads.length; f += step) {
  run.to(f);
  if (!inPlay() || !wanted.has(cam.map)) continue;
  const d = mapData(cam.map);
  const fl = field();
  if (fl[1] - fl[0] < 64) continue;
  let s = stats.get(cam.map);
  if (!s) stats.set(cam.map, (s = { frames: 0, tiles: 0, bad: 0, badFrames: 0, shifted: 0, other: 0, kinds: new Map(), shifts: new Map(), spots: new Map(), examples: [] }));
  s.frames++;
  const base = { x: cam.x + OFFSET.x, y: cam.y + OFFSET.y };
  let at = { ...base, n: count(d, base.x, base.y, fl) };
  if (at.n > 0 && !process.env.STRICT) {
    const R = 8;
    for (let dy = -R; dy <= R && at.n > 0; dy++) {
      for (let dx = -R; dx <= R && at.n > 0; dx++) {
        const n = count(d, base.x + dx, base.y + dy, fl);
        if (n < at.n) at = { x: base.x + dx, y: base.y + dy, n };
      }
    }
    let all = 0;
    visit(d, at.x, at.y, fl, () => all++);
    if (at.n * 2 > all) {
      s.other++;
      continue;
    }
    if (at.n === 0) {
      s.shifted++;
      const k = `${at.x - base.x},${at.y - base.y}`;
      s.shifts.set(k, (s.shifts.get(k) ?? 0) + 1);
      continue;
    }
  }
  let badHere = 0;
  visit(d, at.x, at.y, fl, (tx, ty, sx, sy) => {
    s!.tiles++;
    const want = tileAt(d, tx, ty);
    const got = shownAt(sx, sy);
    if (got.tile === want.tile && got.palette === want.palette) return;
    s!.bad++;
    badHere++;
    const edge = sx < 8 || sx >= 240 || sy < fl[0] + 8 || sy + 16 > fl[1];
    const what = got.tile !== want.tile ? `tile by ${got.by.toString(16)}` : `palette by ${got.attrBy.toString(16)}`;
    const kind = `${edge ? 'edge' : 'inside'} ${what}`;
    s!.kinds.set(kind, (s!.kinds.get(kind) ?? 0) + 1);
    const k = `${tx},${ty}`;
    s!.spots.set(k, (s!.spots.get(k) ?? 0) + 1);
    const line = `f${f} (${tx},${ty}) screen ${sx},${sy} shows ${got.tile.toString(16)}/${got.palette} map ${want.tile.toString(16)}/${want.palette}`;
    if (DUMP) console.log(line);
    else if (s!.examples.length < 6) s!.examples.push(line);
  });
  if (badHere) s.badFrames++;
}
for (const [map, s] of [...stats].sort((p, q) => p[0] - q[0])) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, n]) => `${k}×${n}`).join(' ');
  const sh = [...s.shifts].sort((p, q) => q[1] - p[1]).slice(0, 6).map(([k, n]) => `${k}×${n}`).join(' ');
  console.log(`map ${map.toString(16).padStart(2, '0')}: ${s.frames} frames, ${s.other} showing something else; ${s.shifted} exact only shifted (${sh}); ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  for (const [k, n] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${n} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
