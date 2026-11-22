/**
 * The page's maps and the field's place on them, in one pass over the run (STATUS §6):
 *   node --experimental-strip-types --no-warnings src/maps.ts
 *
 * For every movie frame in play, the field (from the level's first field line to line 231) is placed
 * in the level's world:
 * - levels 1, 3, 5, 6, 7: the decoded map (level.ts, check.ts' `blockAt`), the place registered on the
 *   field's main band (the camera + the level's origin, ±2 px, by the tiles that agree);
 * - level 4 likewise, from the map the game builds in RAM (`$0600`) as it is on the frame;
 * - level 2: the camera's own coordinates (x `$8E:$8D`, y `$90:$8F` + the line; areas 9 and 10 laid
 *   after area 8, `SHIFT`). Its walls are picked column by column from pieces of its map (the ride,
 *   src/experiments/bike-columns.ts) and its ceiling and floor are bands with a scroll of their own,
 *   so its map is gathered: each 8-px cell the field shows, the tile the nametable holds.
 * Each world cell is drawn the first time the field shows it (level 4: the last), with the CHR-RAM and
 * palette of that frame; a cell the field never shows stays clear.
 *
 * Out: out/levels/<level>.png, out/levels/maps.json (the page's levels, each map's world origin),
 * out/levels/place.bin (per movie frame: u8 level, u8 shown, int16 x, int16 y — the field's top-left
 * line on the level's map image; u8 the field's first line).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { LEVELS } from './level.ts';
import { ORIGIN, TOP, camera, levelOf, mapNow, register, samples, worldTile } from './check.ts';

const GATHERED = new Set([2]);
/**
 * Level 2's areas share the camera's x: area 8 runs -225 to 1 281, area 9 (the red corridor) 784 to
 * 1 552, and the ride (area 10) goes on from 1 552. Areas 9 and 10 are laid after area 8 on the map.
 */
const SHIFT: Record<number, number> = { 9: 785, 10: 785 };
const LAST = 231;
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; pattern(a: number): number; palette: Uint8Array; ctrl: number };

interface Canvas {
  cells: Map<number, Uint32Array>;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const canvases = new Map<number, Canvas>();
const key = (cx: number, cy: number) => (cy + 4096) * 16384 + (cx + 4096);
const total = run.pads.length;
const place = Buffer.alloc((total + 1) * 7);
const last = new Map<number, [number, number]>();

for (let f = 1; f <= total; f++) {
  run.to(f);
  const cam = camera(run);
  const lv = levelOf(cam.map);
  if (!lv || !cam.area || m.ram[0xea] >= 1 && m.ram[0xea] < 0x80) continue;
  const top = TOP[lv.level];
  if (!(m.lineMask[140] & 0x08)) continue;
  let dx = 0;
  let dy = 0;
  let d = null;
  if (!GATHERED.has(lv.level)) {
    d = mapNow(run);
    const { ss } = samples(run, top);
    if (!ss.length) continue;
    const [ox, oy] = last.get(lv.level) ?? ORIGIN[lv.level];
    const sub = ss.filter((_, i) => i % 3 === 0);
    let b = register(d, d.blocks, cam, sub, ox, oy, 2);
    if (b.same < sub.length * 0.8) b = register(d, d.blocks, cam, sub, ...ORIGIN[lv.level], 3);
    // Level 4's first area: the ship flies about the field while the camera stands (check.ts FIT:
    // the RAM map sits 55 px right of it there).
    if (b.same < sub.length * 0.8 && lv.level === 4) b = register(d, d.blocks, cam, sub, 55, 0, 10);
    if (b.same < sub.length * 0.8) continue; // a fade or a screen off the map
    dx = b.dx;
    dy = b.dy;
    last.set(lv.level, [dx, dy]);
  }
  // The field's top-left in the world: x at screen 0, y at its first line.
  const wx = cam.x + dx + (GATHERED.has(lv.level) ? (SHIFT[cam.area] ?? 0) : 0);
  const wy = cam.y + top + dy;
  place[f * 7] = lv.level;
  place[f * 7 + 1] = 1;
  place.writeInt16LE(wx, f * 7 + 2);
  place.writeInt16LE(wy, f * 7 + 4);
  place[f * 7 + 6] = top;
  if (!canvases.has(lv.level)) canvases.set(lv.level, { cells: new Map(), x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  const cv = canvases.get(lv.level)!;
  cv.x0 = Math.min(cv.x0, wx);
  cv.y0 = Math.min(cv.y0, wy);
  cv.x1 = Math.max(cv.x1, wx + 256);
  cv.y1 = Math.max(cv.y1, wy + LAST - top + 1);
  // The cells this frame shows, whole: a cell's pixels as the frame's CHR and palette draw it.
  const bgTable = ppu.ctrl & 0x10 ? 0x1000 : 0;
  for (let line = top; line <= LAST; line += 8) {
    for (let sx = 0; sx < 256; sx += 8) {
      const px = wx + sx;
      const py = wy + line - top;
      const cx = Math.floor(px / 8);
      const cy = Math.floor(py / 8);
      const k = key(cx, cy);
      // Level 4's ship comes into its RAM map as the flight goes on: there the last look wins.
      if (cv.cells.has(k) && lv.level !== 4) continue;
      let tile: number;
      let pal: number;
      if (d) {
        const t = worldTile(d, d.blocks, cx, cy);
        if (!t) continue;
        tile = t.tile;
        pal = t.palette;
      } else {
        // The nametable cell under the middle of this world cell on the line that shows it.
        const l = top + cy * 8 + 4 - wy;
        if (l < top || l > LAST) continue;
        const sxm = cx * 8 + 4 - wx;
        if (sxm < 0 || sxm > 255) continue;
        const x = (m.lineX[l] + sxm) & 255;
        const y = m.lineY[l] % 240;
        const nt = m.lineNt[l];
        tile = ppu.vram[nt + (y >> 3) * 32 + (x >> 3)];
        const attr = ppu.vram[nt + 0x3c0 + (y >> 5) * 8 + (x >> 5)];
        pal = (attr >> ((((y >> 3) & 2) << 1) | ((x >> 3) & 2))) & 3;
      }
      const cell = new Uint32Array(64);
      for (let r = 0; r < 8; r++) {
        const lo = ppu.pattern(bgTable + tile * 16 + r);
        const hi = ppu.pattern(bgTable + tile * 16 + r + 8);
        for (let c = 0; c < 8; c++) {
          const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
          cell[r * 8 + c] = NES_RGB[(v ? ppu.palette[pal * 4 + v] : ppu.palette[0]) & 0x3f];
        }
      }
      cv.cells.set(k, cell);
    }
  }
  if (f % 5000 === 0) console.log(`frame ${f}`);
}

mkdirSync('out/levels', { recursive: true });
const levels = [];
for (const lv of LEVELS) {
  const cv = canvases.get(lv.level);
  if (!cv) continue;
  const x0 = Math.floor(cv.x0 / 8) * 8;
  const y0 = Math.floor(cv.y0 / 8) * 8;
  const w = Math.ceil((cv.x1 - x0) / 8) * 8;
  const h = Math.ceil((cv.y1 - y0) / 8) * 8;
  const pixels = new Uint32Array(w * h).fill(0x1000000);
  for (const [k, cell] of cv.cells) {
    const cx = (k % 16384) - 4096;
    const cy = Math.floor(k / 16384) - 4096;
    const ox = cx * 8 - x0;
    const oy = cy * 8 - y0;
    if (ox < 0 || oy < 0 || ox + 8 > w || oy + 8 > h) continue;
    for (let r = 0; r < 8; r++) pixels.set(cell.subarray(r * 8, r * 8 + 8), (oy + r) * w + ox);
  }
  writeFileSync(`out/levels/${lv.level}.png`, encodePng(pixels, w, h, 1));
  levels.push({ n: lv.level, label: `Level ${lv.level} — ${lv.name.toLowerCase()}`, src: `${lv.level}.png`, w, h, x0, y0, gathered: GATHERED.has(lv.level) });
  console.log(`level ${lv.level}: ${w} × ${h}, world origin ${x0},${y0}, ${cv.cells.size} cells`);
}
// The place relative to each map image.
for (let f = 0; f <= total; f++) {
  const n = place[f * 7];
  if (!n) continue;
  const l = levels.find((v) => v.n === n)!;
  place.writeInt16LE(place.readInt16LE(f * 7 + 2) - l.x0, f * 7 + 2);
  place.writeInt16LE(place.readInt16LE(f * 7 + 4) - l.y0, f * 7 + 4);
}
writeFileSync('out/levels/place.bin', place);
writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
