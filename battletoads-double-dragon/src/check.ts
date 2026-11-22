/**
 * The maps against the game (STATUS §5): on movie frames of the run, every field tile the PPU shows
 * is looked up in its nametable and compared with the decoded world (level.ts) at the camera's place,
 * tile and palette. Points are sampled two per tile, near its corners (not the centre), on lines whose
 * scroll is the field's.
 *
 * The place: world x = camera x (`$8E:$8D`) + screen x + DX, world y = camera y (`$90:$8F`) + line + DY;
 * a world tile (tx, ty) is `blockAt(level, tx >> 2, ty >> 2)`.
 *   node --experimental-strip-types --no-warnings src/check.ts <every n frames> [level …]
 *   FIT=<frame> … — the DX, DY that match best on that frame (-64…64).
 */
import { runAt } from './state-cache.ts';
import type { Run } from './run.ts';
import { LEVELS, area, mapData, PRG, prgOf, storageIndex, type Level, type MapData } from './level.ts';

/** The field's first and last line (under the status bar). */
export const FIELD = (process.env.FIELD ?? '40,231').split(',').map(Number);
export const DX = 0;
export const DY = -40;
/** Per level, where the camera's (0, 0) lies on the map, roughly (refined by FIT). */
export const ORIGIN: Record<number, [number, number]> = { 1: [-1, -1], 2: [511, -14], 3: [-1, -7], 4: [0, 0], 5: [-1, -1], 6: [-1, -1], 7: [-1, -1] };

/** The world's block at block (bx, by) of a level: the map row by row, `width` a row, sheared levels too. */
export function blockAt(d: MapData, blocks: Uint8Array, bx: number, by: number): number {
  if (by < -1) return -1;
  const i = storageIndex(d, bx, by);
  if (i < 0 && i >= -d.width && d.mapAt >= 0x8000) return PRG[prgOf(5, d.mapAt) + i];
  return i >= 0 && i < blocks.length ? blocks[i] : -1;
}

export function worldTile(d: MapData, blocks: Uint8Array, tx: number, ty: number) {
  const b = blockAt(d, blocks, tx >> 2, ty >> 2);
  if (b < 0) return null;
  const tile = PRG[prgOf(5, d.tilesAt) + b * 16 + (ty & 3) * 4 + (tx & 3)];
  const attr = PRG[prgOf(5, d.attrAt) + b];
  return { tile, palette: (attr >> (((ty & 2) << 1) | (tx & 2))) & 3 };
}

export function camera(run: Run) {
  const r = run.m.ram;
  let y = (r[0x90] << 8) | r[0x8f];
  if (y >= 0x8000) y -= 0x10000;
  let x = (r[0x8e] << 8) | r[0x8d];
  // Signed too: level 4 starts at x −64, level 2 at −1.
  if (x >= 0xf000) x -= 0x10000;
  return { x, y, area: r[0x15], map: r[0x10] };
}

interface Sample {
  sx: number;
  line: number;
  tile: number;
  palette: number;
}

/** The field's first line on each level (under the status bar; `src/experiments/bands.ts`). */
export const TOP: Record<number, number> = { 1: 36, 2: 32, 3: 44, 4: 36, 5: 41, 6: 36, 7: 36 };

/**
 * The nametable's tile and palette under sample points of the field, on the frame just drawn: lines
 * from `top` to 231 of the main band (the x most of them share; other bands — level 2's floor,
 * level 3's ceiling — are counted apart), two points per tile near its corners.
 */
export function samples(run: Run, top = FIELD[0]): { ss: Sample[]; other: number } {
  const p = run.m.ppu as unknown as { vram: Uint8Array };
  const count = new Map<number, number>();
  for (let line = top; line <= FIELD[1]; line++) count.set(run.m.lineX[line], (count.get(run.m.lineX[line]) ?? 0) + 1);
  const main = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  const out: Sample[] = [];
  let other = 0;
  for (let line = top; line <= FIELD[1]; line++) {
    if (!(run.m.lineMask[line] & 0x08)) continue;
    if (run.m.lineX[line] !== main) {
      other++;
      continue;
    }
    const y = run.m.lineY[line];
    if ((y & 7) !== 1 && (y & 7) !== 6) continue; // near the tile's top and bottom
    for (let sx = 8; sx < 256; sx++) {
      const x = run.m.lineX[line] + sx;
      if ((x & 7) !== 1 && (x & 7) !== 6) continue;
      const nt = run.m.lineNt[line]; // one-screen: every logical nametable is the line's page
      const tx = (x & 255) >> 3;
      const ty = (y % 240) >> 3;
      const tile = p.vram[nt + ty * 32 + tx];
      const attr = p.vram[nt + 0x3c0 + (ty >> 2) * 8 + (tx >> 2)];
      out.push({ sx, line, tile, palette: (attr >> (((ty & 2) << 1) | (tx & 2))) & 3 });
    }
  }
  return { ss: out, other };
}

export function compare(d: MapData, blocks: Uint8Array, cam: { x: number; y: number }, ss: Sample[], dx = DX, dy = DY) {
  let same = 0;
  let apart = 0;
  let outside = 0;
  for (const s of ss) {
    const wx = cam.x + s.sx + dx;
    const wy = cam.y + s.line + dy;
    const w = wx < 0 || wy < -32 ? null : worldTile(d, blocks, wx >> 3, wy >> 3);
    if (!w) outside++;
    else if (w.tile === s.tile && w.palette === s.palette) same++;
    else apart++;
  }
  return { same, apart, outside };
}

/** The best place within ±r px of the level's origin, by the count of tiles that agree. */
export function register(d: MapData, blocks: Uint8Array, cam: { x: number; y: number }, ss: Sample[], ox: number, oy: number, r = 3) {
  let best = { dx: ox, dy: oy, same: -1, apart: 0, outside: 0 };
  for (let dy = oy - r; dy <= oy + r; dy++)
    for (let dx = ox - r; dx <= ox + r; dx++) {
      const c = compare(d, blocks, cam, ss, dx, dy);
      if (c.same > best.same) best = { dx, dy, ...c };
    }
  return best;
}

export function levelOf(map: number): Level | undefined {
  return LEVELS.find((l) => l.map === map);
}

/**
 * The map the column builder reads on this frame: `$10`'s, or, while `$EA` is 1-127 (level 5's
 * rooms), map `$EA` + 9 (`$A305`); `$BE` blocks a row.
 */
export function mapNow(run: Run): MapData {
  const r = run.m.ram;
  const map = r[0xea] >= 1 && r[0xea] < 0x80 ? r[0xea] + 9 : r[0x10];
  const d = mapData(map, r[0xbe], map === 2 ? 232 : undefined);
  // Map 4 (the space flight) is the game's own, in RAM from `$0600`: the blocks as they are now.
  if (d.mapAt < 0x8000) {
    d.rows = Math.floor(0x80 / d.width);
    d.blocks = r.slice(d.mapAt, d.mapAt + d.rows * d.width);
  }
  return d;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!process.env.FIT) {
    const step = Number(process.argv[2] ?? 10);
    const want = process.argv.slice(3).map(Number);
    const run = runAt(0);
    const total = new Map<number, { frames: number; same: number; apart: number; outside: number; other: number; bad: number; worst: [number, number] }>();
    for (let f = 820; f <= 59351; f += step) {
      run.to(f);
      const cam = camera(run);
      const lv = levelOf(cam.map);
      if (!lv || !cam.area || (want.length && !want.includes(lv.level))) continue;
      const d = mapNow(run);
      if (!d.blocks.length) continue;
      const { ss, other } = samples(run, TOP[lv.level]);
      if (!ss.length) continue;
      const [ox, oy] = ORIGIN[lv.level];
      const b = register(d, d.blocks, cam, ss, ox, oy);
      const t = total.get(lv.level) ?? { frames: 0, same: 0, apart: 0, outside: 0, other: 0, bad: 0, worst: [0, 0] };
      t.frames++;
      t.same += b.same;
      t.apart += b.apart;
      t.outside += b.outside;
      t.other += other;
      if (b.apart) t.bad++;
      if (b.apart > t.worst[1]) t.worst = [f, b.apart];
      total.set(lv.level, t);
    }
    for (const [l, t] of [...total].sort((a, b) => a[0] - b[0]))
      console.log(`level ${l}: ${t.frames} frames, ${t.bad} with a tile apart; samples ${t.same} same, ${t.apart} apart, ${t.outside} off the map; ${t.other} lines of other bands; worst frame ${t.worst[0]} (${t.worst[1]})`);
  }
  if (process.env.FIT) {
    for (const f of process.env.FIT.split(',').map(Number)) {
      const run = runAt(f);
      const cam = camera(run);
      const lv = levelOf(cam.map)!;
      const d = mapNow(run);
      const { ss, other } = samples(run, TOP[lv.level]);
      const [ox, oy] = ORIGIN[lv.level] ?? [0, 0];
      const best = register(d, d.blocks, cam, ss, ox, oy, Number(process.env.R ?? 32));
      console.log(`frame ${f}: level ${lv.level} area ${cam.area} cam ${cam.x},${cam.y}: best dx ${best.dx} dy ${best.dy}: ${best.same} same, ${best.apart} apart, ${best.outside} outside of ${ss.length} (${other} lines of other bands)`);
    }
  }
}
