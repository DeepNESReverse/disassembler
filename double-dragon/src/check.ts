/**
 * The decoded areas (level.ts) against the game, frame by frame along the run: on every `step`-th frame
 * in play, every field line the PPU drew (above the status bar) is sampled at two points of every tile
 * it crosses (x + 1 and x + 6), and the nametable's tile and attribute quarter there (the PPU's own
 * per-line scroll, machine.ts `lineX`/`lineY`) are compared with the world's at the same place.
 *
 * Where a line is in the world (STATUS §4): x = the camera x `$DB:$DC` + the screen x; line l shows
 * world y (counting up) = camera y `$DD:$DE` + `TOP` − l. The camera is the one the PPU drew with: the
 * RAM holds the frame's end, so the drawn x is the value ≡ the plane's x mod 256 nearest to it, and the
 * drawn y the value ≡ 240 − line 0's plane y mod 480 nearest to `$DD:$DE`.
 *   node --experimental-strip-types --no-warnings src/check.ts [step, 10] [from] [to]
 * SHOW=1 prints a grid per bad frame (. same, X tile, p quarter, e at the ring's edge, - not compared).
 * TAG=1 counts each interior mismatch under the instruction and PRG page its nametable byte came from.
 */
import { Run } from './run.ts';
import { area, areaOf, areaChr, worldTile, type Area } from './level.ts';
import { special } from './special.ts';
import { Taint, originOffset } from './taint.ts';

const step = Number(process.argv[2] ?? 10);
const from = Number(process.argv[3] ?? 300);
const to = Number(process.argv[4] ?? 31868);
const SHOW = !!process.env.SHOW;
const TAG = !!process.env.TAG;
/** World y of screen line 0 above the camera's y (`TOP`, found here: 239 agrees, STATUS §4). */
const TOP = Number(process.env.TOP ?? 239);
const run = new Run();
const taint = TAG ? new Taint(run.m) : null;
const lastWrite = new Map<number, string>();
const tags = new Map<string, number>();
const drain = () => {
  if (!taint) return;
  for (const w of taint.vramWrites) {
    const o = w.origin !== 0 ? `pc ${w.pc.toString(16)} prg ${(originOffset(w.origin) & ~0xff).toString(16)}` : `pc ${w.pc.toString(16)} not from the ROM`;
    lastWrite.set(w.address & 0xfff, o);
  }
  taint.vramWrites.length = 0;
};
const ppu = run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } };
const sp = special(1);
const areas = new Map<number, Area>();
type Stat = { frames: number; points: number; tile: number; pal: number; edge: number; off: number; firstBad: number[] };
const per = new Map<number, Stat>();
const nearest = (v: number, ref: number, mod: number) => ref + ((((v - ref) % mod) + mod + mod / 2) % mod) - mod / 2;

for (let f = from; f <= to; f += step) {
  if (taint) for (let g = run.frame + 1; g <= f; g++) {
    run.to(g);
    drain();
  }
  run.to(f);
  const ram = run.m.ram;
  if (ram[0x3d] > 3) continue;
  const k = areaOf(ram[0x3d], ram[0x3e]);
  if (k < 0 || ram[0x10a] !== areaChr(k)) continue;
  if (!(run.m.lineMask[100] & 0x08)) continue;
  if (!areas.has(k)) areas.set(k, area(k));
  const a = areas.get(k)!;
  const s = per.get(k) ?? { frames: 0, points: 0, tile: 0, pal: 0, edge: 0, off: 0, firstBad: [] };
  per.set(k, s);
  const nt = ppu.snapshot().nametables;
  const cxRam = ram[0xdb] | (ram[0xdc] << 8);
  const cyRam = ram[0xdd] | (ram[0xde] << 8);
  // Line 0 shows plane y = 240 − the drawn camera y (mod 480): the RAM may already hold the next one.
  const cy = nearest((720 - run.m.lineY[0]) % 480, cyRam, 480);
  const cx = nearest(run.m.lineX[100] & 255, cxRam, 256);
  let bad = 0;
  let points = 0;
  const grid = [...Array(30)].map(() => [...Array(32)].map(() => '-'));
  const mark = (l: number, x: number, c: string) => {
    const g = grid[l >> 3];
    if (g[x >> 3] !== 'X') g[x >> 3] = c;
  };
  // The field: the lines before the status bar (its split resets the plane's y).
  let field = 1;
  while (field < 240 && (run.m.lineY[field] - run.m.lineY[field - 1] + 480) % 480 === 1) field++;
  for (let l = 0; l < field; l++) {
    if (!(run.m.lineMask[l] & 0x08)) continue;
    const py = run.m.lineY[l];
    const wy = cy + TOP - l;
    for (let sx = 0; sx < 256; sx += 8) {
      for (const dx of [1, 6]) {
        const x = sx - (run.m.lineX[l] & 7) + dx;
        if (x < 8 || x > 247) continue;
        const px = (run.m.lineX[l] + x) & 255;
        const mine = worldTile(a, cx + x, wy, sp);
        if (mine.tile < 0) {
          s.off++;
          continue;
        }
        const page = py >= 240 ? 0x800 : 0;
        const at = page + ((py % 240) >> 3) * 32 + (px >> 3);
        const theirs = nt[at];
        const attr = nt[page + 0x3c0 + ((py % 240) >> 5) * 8 + (px >> 5)];
        const quarter = (attr >> ((((py % 240) >> 4) & 1) * 4 + ((px >> 4) & 1) * 2)) & 3;
        points++;
        // The ring's edges: the column or row the camera has just uncovered is written a frame or two
        // after it shows; counted apart.
        const edge = x < 16 || x > 239 || l < 8 || l >= field - 8;
        const same = mine.tile === theirs && mine.quarter === quarter;
        if (!same && edge) {
          s.edge++;
          mark(l, x, 'e');
          continue;
        }
        if (mine.tile !== theirs && TAG) {
          const key = `area ${k}: ${lastWrite.get(at & 0xfff) ?? '?'}`;
          tags.set(key, (tags.get(key) ?? 0) + 1);
        }
        if (mine.tile !== theirs) {
          s.tile++;
          bad++;
          mark(l, x, 'X');
        } else if (mine.quarter !== quarter) {
          s.pal++;
          bad++;
          mark(l, x, 'p');
        } else mark(l, x, grid[l >> 3][x >> 3] === '-' ? '.' : grid[l >> 3][x >> 3]);
      }
    }
  }
  s.frames++;
  s.points += points;
  if (bad && s.firstBad.length < 6) s.firstBad.push(f);
  if (bad && SHOW) console.log(`frame ${f} area ${k} camera ${cx},${cy}: ${bad} bad\n${grid.map((g) => g.join('')).join('\n')}`);
}
for (const [k, s] of [...per].sort((a, b) => a[0] - b[0])) {
  console.log(
    `area ${k}: ${s.frames} frames, ${s.points} points, ${s.tile} tiles and ${s.pal} quarters differ, ${s.edge} at the edges, ` +
      `${s.off} off the map; first bad frames ${s.firstBad.join(' ') || '-'}`,
  );
}
for (const [key, n] of [...tags].sort()) console.log(`  ${key}: ${n}`);
