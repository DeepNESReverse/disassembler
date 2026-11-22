/**
 * The decoded areas (level.ts) against the game, frame by frame along the run: on every `step`-th
 * frame, every field line the PPU drew (the lines before the status bar's split: their nametable-plane
 * y steps by one a line) is sampled at two points of every tile it crosses (x + 1 and x + 6 of the
 * tile, skipping the ring's edge tiles), and the nametable's tile and attribute quarter there are
 * compared with the area's tile and quarter at the same place.
 *
 * Where the plane is in the world: x ≡ the camera x (`$D0:$D1`) mod 256; the camera's y counts up, and
 * line l of the screen shows plane y = (240 − y + l) mod 480 (STATUS §4). The camera is the one the PPU
 * drew with: the RAM cell's value is at the frame's end, so the drawn one is the value ≡ the plane's
 * nearest to it.
 *   node --experimental-strip-types --no-warnings src/check.ts [step, 10] [from] [to]
 */
import { Run } from './run.ts';
import { areaMap, areaTile, areaPalette, screen, tileOf, EVENT_PAGE, type AreaMap } from './level.ts';
import { Taint, originOffset } from './taint.ts';

const step = Number(process.argv[2] ?? 10);
/** SHOW=1: a grid per bad frame (one character a tile: . same, X tile, p quarter, e at an edge, - not compared). */
const SHOW = !!process.env.SHOW;
const from = Number(process.argv[3] ?? 320);
const to = Number(process.argv[4] ?? 33521);
const run = new Run();
/**
 * TAG=1: every nametable write is followed back to the ROM (taint.ts) from the start, and each
 * interior mismatch is counted under the 8 KB PRG bank its tile came from and the instruction that
 * put it in the NMI's buffer — to tell the map's builder from what is drawn over it.
 */
const TAG = !!process.env.TAG;
const taint = TAG ? new Taint(run.m) : null;
const lastWrite = new Map<number, string>();
const tags = new Map<string, number>();
const drain = () => {
  if (!taint) return;
  for (const w of taint.vramWrites) {
    const o = w.origin >= 0 ? `prg ${(originOffset(w.origin) & ~0xff).toString(16).padStart(5, "0")}` : 'not from the ROM';
    lastWrite.set(w.address & 0xfff, o);
  }
  taint.vramWrites.length = 0;
};
const ppu = run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } };
const maps = new Map<number, AreaMap>();
const per = new Map<number, { frames: number; points: number; tile: number; pal: number; edge: number; event: number; skipped: number; firstBad: number[] }>();
const nearest = (v: number, ref: number, mod: number) => ref + ((((v - ref) % mod) + mod + mod / 2) % mod) - mod / 2;

for (let f = from; f <= to; f += step) {
  if (taint) for (let g = run.frame + 1; g <= f; g++) {
    run.to(g);
    drain();
  }
  run.to(f);
  const ram = run.m.ram;
  const area = ram[0x422];
  if (!maps.has(area)) maps.set(area, areaMap(area));
  const m = maps.get(area)!;
  const s = per.get(area) ?? { frames: 0, points: 0, tile: 0, pal: 0, edge: 0, event: 0, skipped: 0, firstBad: [] };
  per.set(area, s);
  // Not in play: the fade-in/out, the cards (rendering off, or the field's plane not stepping).
  if (!(run.m.lineMask[100] & 0x08)) continue;
  const nt = ppu.snapshot().nametables;
  const cxRam = ram[0xd0] | (ram[0xd1] << 8);
  const cyRam = ram[0xd2] | (ram[0xd3] << 8);
  // The field is the band of lines scrolled to the camera's x: the x most lines above the status bar
  // start at. Area 1's roof has a band above it scrolled apart (the chopper flying in, STATUS §4).
  const xs = new Map<number, number>();
  for (let l = 0; l < 190; l++) if (run.m.lineMask[l] & 0x08) xs.set(run.m.lineX[l] & 255, (xs.get(run.m.lineX[l] & 255) ?? 0) + 1);
  const fieldX = [...xs].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const cx = nearest(fieldX, cxRam, 256);
  let l0 = 0;
  while (l0 < 190 && (run.m.lineX[l0] & 255) !== fieldX) l0++;
  const cy = nearest((240 + l0 - run.m.lineY[l0] + 480) % 480, cyRam, 480);
  const height = m.rows * 240;
  let bad = 0;
  let points = 0;
  const grid = [...Array(30)].map(() => [...Array(32)].map(() => '-'));
  const mark = (l: number, x: number, c: string) => {
    const g = grid[l >> 3];
    if (g[x >> 3] !== 'X') g[x >> 3] = c;
  };
  let field = l0;
  while (field < 240 && !((run.m.lineY[field] - run.m.lineY[l0] - field + l0 + 960) % 480)) field++;
  for (let l = l0; l < field; l++) {
    if (!(run.m.lineMask[l] & 0x08) || (run.m.lineX[l] & 255) !== fieldX) continue;
    const py = run.m.lineY[l];
    const wy = height - 240 - cy + l; // the map's y, top down
    for (let sx = 8; sx < 248; sx += 8) {
      for (const dx of [1, 6]) {
        const x = sx - ((run.m.lineX[l] & 7)) + dx;
        if (x < 8 || x > 247) continue;
        const px = (run.m.lineX[l] + x) & 255;
        const wx = cx + x;
        const mine = areaTile(m, wx >> 3, wy >> 3);
        if (mine < 0) {
          s.skipped++;
          continue;
        }
        const page = py >= 240 ? 0x800 : 0;
        const theirs = nt[page + ((py % 240) >> 3) * 32 + (px >> 3)];
        const attr = nt[page + 0x3c0 + ((py % 240) >> 5) * 8 + (px >> 5)];
        const quarter = (attr >> ((((py % 240) >> 4) & 1) * 4 + ((px >> 4) & 1) * 2)) & 3;
        points++;
        // The ring's edges: the column or row the camera has just uncovered is written (tiles, then
        // attributes) a frame or two after it shows (STATUS §4); counted apart.
        const edge = x < 16 || x > 239 || l < l0 + 8 || l >= field - 8;
        if (edge && (mine !== theirs || areaPalette(m, wx >> 3, wy >> 3) !== quarter)) {
          s.edge++;
          mark(l, x, 'e');
          continue;
        }
        // An event page (level.ts EVENT_PAGE) drawn into the ring column by column once its event
        // has begun (the column pointer $0644:$0645 at $0400 or past it).
        const ev = EVENT_PAGE[area];
        if (mine !== theirs && ev !== undefined && (ram[0x644] | (ram[0x645] << 8)) >= 0x400) {
          if (tileOf(screen(ev), (wx >> 3) & 31, ((wy >> 3) % 30 + 30) % 30) === theirs) {
            s.event++;
            mark(l, x, 'v');
            continue;
          }
        }
        if (mine !== theirs && TAG) {
          const k = `area ${area}: ${lastWrite.get((page + ((py % 240) >> 3) * 32 + (px >> 3)) & 0xfff) ?? '?'}`;
          tags.set(k, (tags.get(k) ?? 0) + 1);
        }
        if (mine !== theirs) {
          s.tile++;
          bad++;
          mark(l, x, 'X');
        } else if (areaPalette(m, wx >> 3, wy >> 3) !== quarter) {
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
  if (bad && SHOW) console.log(`frame ${f} area ${area} camera ${cx},${cy} (RAM ${cxRam},${cyRam}): ${bad} bad\n${grid.map((g) => g.join('')).join('\n')}`);
}
for (const [area, s] of [...per].sort((a, b) => a[0] - b[0])) {
  console.log(
    `area ${String(area).padStart(2)}: ${s.frames} frames, ${s.points} points, ${s.tile} tiles and ${s.pal} quarters differ, ${s.edge} at the edges, ${s.event} from the event page, ` +
      `${s.skipped} outside the screen list; first bad frames ${s.firstBad.join(' ') || '-'}`,
  );
}
for (const [k, n] of [...tags].sort()) console.log(`  ${k}: ${n}`);
