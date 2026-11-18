/**
 * The decoded scenes against the game, tile by tile, on frames of the run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step] [scene …]
 *   EXAMPLES=1 : a few differing tiles per scene;  DUMP=1 : all of them
 *
 * The field is the screen lines drawn with the scroll of line 140 (below the status bar; in the
 * scenes with bands of their own scroll, the band that moves with the camera). For every map tile
 * wholly inside it, the tile the PPU shows there — its nametable cell, found through that line's
 * scroll (machine.ts lineX/lineY) — is compared with the decoded one: tile number and palette.
 * The place is the camera `$B4:$B1`, map y = nametable y − 48 (level.ts; the street's field has a
 * vertical scroll of its own, line 140's); a frame is drawn with the
 * scroll the NMI set from the frame before, so the place is made exact by the field's own scroll. A frame where
 * more than half the tiles differ shows something else (a text screen, a fade) and is counted apart.
 */
import { Run } from './run.ts';
import { scene, tileAt, TOP, type Scene } from './level.ts';

const args = process.argv.slice(2).map(Number);
const step = args[0] || 1;
const wanted = new Set(args.length > 1 ? args.slice(1) : [...Array(12).keys()]);

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const writer = new Int32Array(0x1000).fill(-1);
const ntWriter = new Int32Array(0x1000);
let pc = 0;
// Most nametable writes are the NMI's copy of the buffer `$0300` (`$CCCB`-`$CD32`): such a write
// is tagged with the code that put the byte in the buffer (the last buffer byte read), and the
// copies of `$0640`'s attribute buffer (`$CD34`) with the code that filled that one.
const bufWriter = new Int32Array(0x800).fill(-1);
let lastBuf = -1;
m.hooks.exec = (p) => {
  pc = p;
};
m.hooks.read = (a) => {
  if (a >= 0x300 && a < 0x400) lastBuf = a;
  if (a >= 0x640 && a < 0x660) lastBuf = a;
};
m.hooks.write = (a) => {
  if ((a >= 0x300 && a < 0x400) || (a >= 0x640 && a < 0x660)) {
    bufWriter[a] = m.prgOffset(pc);
    return;
  }
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  const copy = pc >= 0xcccb && pc < 0xce00 && lastBuf >= 0;
  writer[ppu.bank((at >> 10) & 3) + (at & 0x3ff)] = copy ? bufWriter[lastBuf] : m.prgOffset(pc);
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

/** Where line `l` is in the field's 192 rows (the field's nametable rows 6-29; -1 above them). */
function rel(l: number): number {
  const y = m.lineY[l] % 240;
  return y < TOP ? -1 : y - TOP;
}

/**
 * The lines drawn with line 140's scroll, as [first, last] (the field). The street's field wraps
 * from its last nametable row to its first (the IRQ `$FBAF` sets the PPU address `$49:$48` at the
 * field's top): its rows count on mod 192.
 */
function field(): [number, number] {
  const fx = m.lineX[140];
  const r = rel(140);
  const same = (l: number) => m.lineX[l] === fx && rel(l) >= 0 && (((rel(l) - r - (l - 140)) % 192) + 192) % 192 === 0;
  let a = 140;
  let b = 140;
  while (a > TOP && same(a - 1)) a--;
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

/** Each map tile wholly in the field, with x the map x of the screen's left edge and y the map y line
 *  140 shows: `each(tx, ty, sx, sy)`. */
function visit(l: Scene, x: number, y: number, [top, bottom]: [number, number], each: (tx: number, ty: number, sx: number, sy: number) => void) {
  for (let ty = Math.max(0, Math.ceil((y + top - 140) / 8)); ty < l.height / 8 && ty * 8 + 7 <= y + bottom - 140; ty++) {
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx < l.width / 8 && tx * 8 - x + 8 <= 256; tx++) {
      if (tileAt(l, tx, ty)) each(tx, ty, tx * 8 - x, 140 + ty * 8 - y);
    }
  }
}

function count(l: Scene, x: number, y: number, f: [number, number]): { n: number; all: number } {
  let n = 0;
  let all = 0;
  visit(l, x, y, f, (tx, ty, sx, sy) => {
    all++;
    const want = tileAt(l, tx, ty)!;
    const got = shown(sx + 4, sy + 4);
    if (got.tile !== want.tile || got.palette !== want.palette) n++;
  });
  return { n, all };
}

const scenes = new Map<number, Scene>();
const DUMP = !!process.env.DUMP;
type Stats = { frames: number; tiles: number; bad: number; badFrames: number; shifted: number; other: number; kinds: Map<string, number>; shifts: Map<string, number>; spots: Map<string, number>; examples: string[]; otherFrames: number[] };
const stats = new Map<number, Stats>();
const from = Number(process.env.FROM ?? 282);
const to = Math.min(Number(process.env.TO ?? Infinity), run.pads.length - 1);
for (let f = from; f <= to; f += step) {
  run.to(f);
  const n = m.ram[0x42];
  if (!wanted.has(n)) continue;
  if ((m.lineMask[140] & 0x08) === 0) continue;
  const fl = field();
  if (fl[1] - fl[0] < 32) continue;
  if (!scenes.has(n)) scenes.set(n, scene(n));
  const l = scenes.get(n)!;
  let s = stats.get(n);
  if (!s) stats.set(n, (s = { frames: 0, tiles: 0, bad: 0, badFrames: 0, shifted: 0, other: 0, kinds: new Map(), shifts: new Map(), spots: new Map(), examples: [], otherFrames: [] }));
  s.frames++;
  // The place: the camera `$B4:$B1` and 192 × `$82` + `$81`, made exact by the field's own scroll
  // (the frame is drawn with the scroll of the frame before): x ≡ line 140's x (mod 512), the map y
  // of line 140 ≡ its field row (mod 192).
  const base = (m.ram[0xb4] << 8) | m.ram[0xb1];
  const v = m.ram[0x82] * 192 + m.ram[0x81];
  const x = base + ((((m.lineX[140] - base) % 512) + 768) % 512) - 256;
  const y = rel(140) + 192 * Math.round((v + 140 - TOP - rel(140)) / 192);
  const at = { x, y, ...count(l, x, y, fl) };
  if (at.x !== base) {
    s.shifted++;
    const k = `${at.x - base}`;
    s.shifts.set(k, (s.shifts.get(k) ?? 0) + 1);
  }
  if (at.n * 2 > at.all) {
    s.other++;
    if (s.otherFrames.length < 12) s.otherFrames.push(f);
    continue;
  }
  let badHere = 0;
  visit(l, at.x, at.y, fl, (tx, ty, sx, sy) => {
    s!.tiles++;
    const want = tileAt(l, tx, ty)!;
    const got = shown(sx + 4, sy + 4);
    if (got.tile === want.tile && got.palette === want.palette) return;
    s!.bad++;
    badHere++;
    const what = got.tile !== want.tile ? `tile by ${got.by.toString(16)}` : `palette by ${got.attrBy.toString(16)}`;
    s!.kinds.set(what, (s!.kinds.get(what) ?? 0) + 1);
    const k = `${tx},${ty}`;
    s!.spots.set(k, (s!.spots.get(k) ?? 0) + 1);
    const line = `f${f} (${tx},${ty}) screen ${sx},${sy} cam ${at.x},${at.y} shows ${got.tile.toString(16)}/${got.palette} map ${want.tile.toString(16)}/${want.palette}`;
    if (DUMP) console.log(line);
    else if (s!.examples.length < 6) s!.examples.push(line);
  });
  if (badHere) s.badFrames++;
}
for (const [n, s] of [...stats].sort((p, q) => p[0] - q[0])) {
  const spots = [...s.spots].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([k, c]) => `${k}×${c}`).join(' ');
  const sh = [...s.shifts].sort((p, q) => q[1] - p[1]).slice(0, 6).map(([k, c]) => `${k}×${c}`).join(' ');
  console.log(`scene ${n}: ${s.frames} frames, ${s.other} showing something else${s.other ? ` (${s.otherFrames.join(' ')}…)` : ''}; ${s.shifted} with the field's x off the camera (${sh}); ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  for (const [k, c] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${c} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
