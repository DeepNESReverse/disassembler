/**
 * The decoded levels against the game, tile by tile, on frames of the TAS (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/check.ts [step] [level …]
 *   EXAMPLES=1 : a few differing tiles per level;  DUMP=1 : all of them
 *
 * The field is the screen lines drawn with the scroll of line 120 (above the status bar; on the
 * trucks and the train, the band that scrolls with the camera, the whole field when they all do). For every
 * world tile wholly inside the field, the tile the PPU shows there — its nametable cell, found
 * through that line's scroll (machine.ts lineX/lineY) — is compared with the decoded one: tile
 * number and palette. Each frame is drawn from the camera of the frame before (the NMI writes
 * the scroll before the game moves it), so the place is searched around it:
 *   x = $0203:$0202, y = the drops of the sections before ($0241, level.ts) + $74,
 * within ±8 px, and ±the last drop (the frame the game starts the next section). A frame where more
 * than half the tiles differ shows something else (a text screen, a fade) and is counted apart.
 */
import { Run } from './run.ts';
import { changesOf, level, mapOf, tileAt, type Level } from './level.ts';

const args = process.argv.slice(2).map(Number);
const step = args[0] || 1;
const wanted = new Set(args.length > 1 ? args.slice(1) : [0, 1, 2, 3, 4, 5, 6, 7]);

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

/** The lines drawn with line 120's scroll, as [first, last] (the field). */
function field(): [number, number] {
  const fx = m.lineX[120];
  const fy = m.lineY[120] - 120;
  const same = (l: number) => m.lineX[l] === fx && (m.lineY[l] - l - fy) % 480 === 0;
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

/** Each world tile wholly in the field at camera (x, y) with a decoded tile: `each(tx, ty, sx, sy)`. */
function visit(l: Level, x: number, y: number, [top, bottom]: [number, number], each: (tx: number, ty: number, sx: number, sy: number) => void) {
  for (let ty = Math.max(0, Math.ceil((y + top) / 8)); ty < l.height / 8 && ty * 8 - y + 7 <= bottom; ty++) {
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx < l.width / 8 && tx * 8 - x + 8 <= 256; tx++) {
      if (tileAt(l, tx, ty)) each(tx, ty, tx * 8 - x, ty * 8 - y);
    }
  }
}

function count(l: Level, x: number, y: number, f: [number, number]): { n: number; all: number } {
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

const levels = new Map<number, Level>();
const DUMP = !!process.env.DUMP;
type Stats = { frames: number; tiles: number; bad: number; badFrames: number; shifted: number; other: number; kinds: Map<string, number>; shifts: Map<string, number>; spots: Map<string, number>; examples: string[] };
const stats = new Map<number, Stats>();
for (let f = 284; f < run.pads.length; f += step) {
  run.to(f);
  const n = mapOf(m.ram);
  if (!wanted.has(n)) continue;
  if ((m.lineMask[120] & 0x08) === 0) continue;
  const fl = field();
  if (fl[1] - fl[0] < 64) continue;
  if (!levels.has(n)) levels.set(n, level(n));
  const l = levels.get(n)!;
  let s = stats.get(n);
  if (!s) stats.set(n, (s = { frames: 0, tiles: 0, bad: 0, badFrames: 0, shifted: 0, other: 0, kinds: new Map(), shifts: new Map(), spots: new Map(), examples: [] }));
  s.frames++;
  const changes = changesOf(n); // none on map 7: the corridor lies at y 0
  const section = Math.min(m.ram[0x241], changes.length);
  const drop = changes.slice(0, section).reduce((t, c) => t + c.down, 0);
  const base = { x: (m.ram[0x203] << 8) | m.ram[0x202], y: drop + m.ram[0x74] };
  const first = count(l, base.x, base.y, fl);
  let at = { ...base, ...first };
  if (at.n > 0) {
    const ys = [0, ...(section > 0 ? [-changes[section - 1].down] : []), ...(section < changes.length ? [changes[section].down] : [])];
    for (const oy of ys) {
      for (let dy = -8; dy <= 8 && at.n > 0; dy++) {
        for (let dx = -8; dx <= 8 && at.n > 0; dx++) {
          const c = count(l, base.x + dx, base.y + oy + dy, fl);
          if (c.n < at.n) at = { x: base.x + dx, y: base.y + oy + dy, ...c };
        }
      }
    }
    if (at.n * 2 > at.all) {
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
  visit(l, at.x, at.y, fl, (tx, ty, sx, sy) => {
    s!.tiles++;
    const want = tileAt(l, tx, ty)!;
    const got = shown(sx + 4, sy + 4);
    if (got.tile === want.tile && got.palette === want.palette) return;
    s!.bad++;
    badHere++;
    const edge = sx < 8 || sx >= 240 || sy < fl[0] + 8 || sy + 16 > fl[1];
    const what = got.tile !== want.tile ? `tile by ${got.by.toString(16)}` : `palette by ${got.attrBy.toString(16)}`;
    const kind = `${edge ? 'edge' : 'inside'} ${what}`;
    s!.kinds.set(kind, (s!.kinds.get(kind) ?? 0) + 1);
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
  console.log(`level ${n}: ${s.frames} frames, ${s.other} showing something else; ${s.shifted} exact only shifted (${sh}); ${s.badFrames} frames differ, ${s.bad} of ${s.tiles} tiles${s.bad ? `; most at ${spots}` : ''}`);
  for (const [k, c] of [...s.kinds].sort((p, q) => q[1] - p[1]).slice(0, 8)) console.log(`   ${c} ${k}`);
  if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
}
