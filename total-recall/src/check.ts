/**
 * The maps against the game (STATUS §5): every `step`-th frame of the run on this NES, every field
 * tile the PPU drew is compared with the decoded area (level.ts, saved by render.ts) — its tile
 * number and its sub-palette, at two points of the tile — and the mismatches are counted per area.
 *
 * Where a line comes from: the field is the lines below the status bar's split (line 39 on: the NMI
 * points the PPU at nametable row 0 and `$10` / `$11 & 1`, `$C057-$C070`), each line's x in the
 * 512-px plane and its y read off the PPU (`Machine.lineX/lineY`). The plane's x is unrolled to the
 * area's x by the camera `$11:$10` (the RAM is a frame ahead of the picture, so the nearest
 * x ≡ plane x mod 512 to it). Nametable row r is the map's block row r >> 1 (rows 0-25; the status
 * bar is rows 26-29). Only frames in play: the area's set-up done, the background on.
 *   node --experimental-strip-types --no-warnings src/check.ts [step=10] [area …]
 */
import { existsSync } from 'node:fs';
import { blockAt, loadArea, tileOf, type Area } from './level.ts';
import { Run } from './run.ts';

const [stepArg = '10', ...only] = process.argv.slice(2);
const step = Number(stepArg);
const want = only.map(Number);
const dir = new URL('../out/levels/', import.meta.url).pathname;
const areas = new Map<number, Area>();
const areaOf = (n: number) => {
  if (!areas.has(n) && existsSync(`${dir}a${n}.json`)) areas.set(n, loadArea(n));
  return areas.get(n);
};

interface Tally {
  frames: number;
  tiles: number;
  tileBad: number;
  palBad: number;
  /** Mismatching places by the map's x column, to see where. */
  where: Map<number, number>;
  /** Mismatches by the instruction that last wrote the nametable byte. */
  writers: Map<number, number>;
}
const tally = new Map<number, Tally>();
const run = new Run();
const m = run.m;
const last = run.pads.length;
let setUpAt = -1, setUpArea = -1;
const before = m.hooks.exec;
let pcNow = 0;
m.hooks.exec = (pc) => {
  before?.(pc);
  pcNow = pc;
  if (pc === 0xc8f7) {
    setUpAt = run.frame + 1;
    setUpArea = m.ram[0xa6];
  }
};
// Who last wrote each nametable byte (vertical mirroring: logical nametables 0/2 and 1/3 are one).
const writer = new Uint16Array(0x800);
const beforeWrite = m.hooks.write;
m.hooks.write = (a, v) => {
  beforeWrite?.(a, v);
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at >= 0x2000 && at < 0x3000) writer[(((at >> 10) & 1) << 10) | (at & 0x3ff)] = pcNow;
};
for (let f = 1; f <= last; f++) {
  run.to(f);
  if (f % step) continue;
  const n = m.ram[0xa6];
  if (want.length && !want.includes(n)) continue;
  if (setUpArea !== n || f < setUpAt + 2) continue;
  const a = areaOf(n);
  if (!a) continue;
  const snap = m.ppu.snapshot();
  // No fades: a fade in or out (the header's colours stepped down, the walk to an exit) is when the
  // game draws the next screen into the nametables. A frame with more than half of the twelve
  // background colours off the area's is a fade; fewer is the area's own colour cycling (areas 5,
  // 11, 14 flash one or two sub-palettes while they are played).
  const off = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15].filter((i) => snap.palette[i] !== a.palette[i]).length;
  if (process.env.FADES !== '1' && off > 6) continue;
  const nt = snap.nametables;
  const cam = (m.ram[0x11] << 8) | m.ram[0x10];
  const t = tally.get(n) ?? { frames: 0, tiles: 0, tileBad: 0, palBad: 0, where: new Map(), writers: new Map() };
  let counted = false;
  for (let line = 39; line < 240; line++) {
    if (!(m.lineMask[line] & 0x08)) continue;
    const y = m.lineY[line];
    if ((y & 7) !== 2 && (y & 7) !== 5) continue; // two points of each tile row
    if (y >= 208) continue;
    const px = m.lineX[line];
    for (let sx = 4; sx < 256; sx += 8) {
      const plane = (px + sx) & 511;
      // The area's x: the one ≡ plane (mod 512) nearest the camera's view.
      let x = plane + Math.round((cam + sx - plane) / 512) * 512;
      if (sx < 8 && !(m.lineMask[line] & 0x02)) continue; // left 8 px hidden
      const b = blockAt(a, x, y);
      if (b < 0) continue;
      const ntIndex = (plane >> 8) & 1;
      const col = (plane & 255) >> 3, row = y >> 3;
      const tile = nt[ntIndex * 0x400 + row * 32 + col];
      const attr = nt[ntIndex * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
      const pal = (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
      const q = ((x >> 3) & 1) | (((y >> 3) & 1) << 1);
      t.tiles++;
      counted = true;
      if (tile !== tileOf(b, q)) {
        t.tileBad++;
        t.where.set(x >> 4, (t.where.get(x >> 4) ?? 0) + 1);
        const w = writer[(ntIndex << 10) | (row * 32 + col)];
        t.writers.set(w, (t.writers.get(w) ?? 0) + 1);
        // DETAIL=n: the first n mismatches of each area, with both tiles.
        if (t.tileBad <= Number(process.env.DETAIL ?? 0))
          console.log(
            `area ${n} frame ${f}: x ${x} y ${y} (block ${x >> 4},${y >> 4}) game tile $${tile.toString(16)} map $${tileOf(b, q).toString(16)} (block $${b.toString(16)})`
          );
      } else if (pal !== (b & 3)) t.palBad++;
      x = 0;
    }
  }
  if (counted) t.frames++;
  tally.set(n, t);
}
console.log(`every ${step}th frame; tiles sampled at two points each`);
console.log('| area | frames | tiles | tile differs | palette differs | columns with most misses | who wrote them |');
console.log('|---|---|---|---|---|---|---|');
for (const [n, t] of tally) {
  const top = [...t.where].sort((p, q) => q[1] - p[1]).slice(0, 6).map(([c, k]) => `${c}:${k}`).join(' ');
  const who = [...t.writers]
    .sort((p, q) => q[1] - p[1])
    .map(([pc, k]) => `$${pc.toString(16).toUpperCase()}:${k}`)
    .join(' ');
  console.log(`| ${n} | ${t.frames} | ${t.tiles} | ${t.tileBad} | ${t.palBad} | ${top} | ${who} |`);
}
