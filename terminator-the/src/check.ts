/**
 * The camera against the decoded maps, every frame of the run (STATUS §4): for each frame in play
 * (rendering on, the record `$0537` 0-16), the field's tiles as the PPU drew them — the nametable
 * tile under two points near each tile's corners on every 8th line from line 32 — against the map
 * (render.ts decodeMap) at the camera (camera.ts). Prints the frames under 90 % and a summary.
 *   node --experimental-strip-types --no-warnings src/check.ts [from] [to] [--search]
 * --search: for each frame, the best map position by brute force (to find the camera's rule).
 */
import { Run } from '../libs/kit/src/run.ts';
import { COUNT, record } from './level.ts';
import { decodeMap, type MapData } from './render.ts';
import { cameraOf, FIELD_TOP, FIELD_LINES } from './camera.ts';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const search = process.argv.includes('--search');
const from = Number(args[0] ?? 0);
const to = Number(args[1] ?? 22741);
const maps: MapData[] = Array.from({ length: COUNT }, (_, i) => decodeMap(record(i)));

type M = { ram: Uint8Array; lineX: Int16Array; lineY: Int16Array; lineMask: Uint8Array; ppu: { vram: Uint8Array; bank(n: number): number } };

/** The nametable tile the PPU drew at screen (sx, line). */
function screenTile(m: M, sx: number, line: number) {
  const wx = (m.lineX[line] + sx) % 512;
  const wy = ((m.lineY[line] % 480) + 480) % 480;
  const nt = m.ppu.bank((wx >> 8) | ((wy >= 240 ? 1 : 0) << 1));
  return m.ppu.vram[nt + ((wy % 240) >> 3) * 32 + ((wx & 255) >> 3)];
}

/** Share of the field's tiles that are `map`'s with the screen's top-left of the field at world (x, y). */
export function match(m: M, map: MapData, x: number, y: number) {
  let hit = 0;
  let all = 0;
  for (let line = FIELD_TOP + 1; line < FIELD_TOP + FIELD_LINES; line += 8)
    for (let sx = 1; sx < 256; sx += 8) {
      for (const [dx, dy] of [[0, 0], [6, 6]]) {
        const wx = x + sx + dx;
        const wy = y + line + dy - FIELD_TOP;
        if (wx < 0 || wy < 0 || wx >= map.w * 8 || wy >= map.h * 8 || line + dy >= 240) continue;
        all++;
        if (screenTile(m, sx + dx, line + dy) === map.tiles[(wy >> 3) * map.w + (wx >> 3)]) hit++;
      }
    }
  return all ? hit / all : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  run.to(from);
  const m = run.m as unknown as M;
  let frames = 0;
  let good = 0;
  const bad: string[] = [];
  for (let f = from + 1; f <= to; f++) {
    run.to(f);
    const rec = m.ram[0x537];
    if (rec >= COUNT || !(m.lineMask[140] & 0x08)) continue;
    const map = maps[rec];
    const cam = cameraOf(m, rec);
    if (search) {
      let best = { x: 0, y: 0, s: 0 };
      const xs = record(rec).mode ? [0] : Array.from({ length: map.w * 8 - 255 }, (_, i) => i);
      const ys = record(rec).mode ? Array.from({ length: map.h * 8 - FIELD_LINES + 1 }, (_, i) => i) : [0];
      for (const x of xs) for (const y of ys) {
        const s = match(m, map, x, y);
        if (s > best.s) best = { x, y, s };
      }
      console.log(`frame ${f} rec ${rec} cam ${m.ram[0x738] | (m.ram[0x739] << 8)} best ${best.x},${best.y} ${(best.s * 100).toFixed(0)}% rule ${cam.x},${cam.y}`);
      continue;
    }
    frames++;
    const s = match(m, map, cam.x, cam.y);
    if (s >= 0.9) good++;
    else bad.push(`${f}:${rec}:${(s * 100).toFixed(0)}`);
  }
  if (!search) {
    console.log(`${good} of ${frames} frames in play at 90 % or more`);
    // Runs of frames under 90 %, as from-to:record:lowest %.
    const runs: string[] = [];
    let cur: { a: number; b: number; rec: string; low: number } | null = null;
    for (const t of bad) {
      const [fs, rec, ps] = t.split(':');
      const f = Number(fs);
      if (cur && f === cur.b + 1 && rec === cur.rec) {
        cur.b = f;
        cur.low = Math.min(cur.low, Number(ps));
      } else {
        if (cur) runs.push(`${cur.a}-${cur.b}:${cur.rec}:${cur.low}`);
        cur = { a: f, b: f, rec, low: Number(ps) };
      }
    }
    if (cur) runs.push(`${cur.a}-${cur.b}:${cur.rec}:${cur.low}`);
    console.log(`under 90 %: ${bad.length} frames in ${runs.length} runs — ${runs.join(' ')}`);
  }
}
