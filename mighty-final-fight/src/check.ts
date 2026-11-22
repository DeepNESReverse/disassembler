/**
 * The decoded parts (level.ts) against the game, frame by frame along the run: on every `step`-th
 * frame, every playfield line the PPU drew (nametable rows 4-23, the band under the status bar) is
 * sampled at two points of every tile it crosses (x + 1 and x + 6 of the tile), and the nametable's tile
 * and attribute quarter there are compared with the part's tile and quarter at the same place.
 *
 * Where the plane is in the world: the line's x ≡ the camera x (`$2D:$FC`) mod 256 (the nametables are
 * mirrored horizontally: `$2000` and `$2400` are one page, a ring 256 px wide). The camera is the one
 * the PPU drew with: the RAM cell's value is at the frame's end, so the drawn one is the value ≡ the
 * line's x nearest to it.
 *   node --experimental-strip-types --no-warnings src/check.ts [step, 10] [from] [to]
 * SHOW=1 prints a grid per bad frame (. same, X tile, p quarter, e at an edge); TAG=1 counts each
 * mismatch under the instruction and PRG bank its tile came from (taint.ts).
 */
import { Run } from './run.ts';
import { ROWS, TOP_ROW, drawnTile, partOf, partPalette, type Part } from './level.ts';
import { Taint, originOffset } from './taint.ts';

const step = Number(process.argv[2] ?? 10);
const SHOW = !!process.env.SHOW;
const from = Number(process.argv[3] ?? 480);
const to = Number(process.argv[4] ?? 29216);
const run = new Run();
const TAG = !!process.env.TAG;
const taint = TAG ? new Taint(run.m) : null;
const lastWrite = new Map<number, string>();
const tags = new Map<string, number>();
const drain = () => {
  if (!taint) return;
  for (const w of taint.vramWrites) {
    const o = w.origin === 0 ? 'unknown' : `${w.origin > 0 ? 'data' : 'imm'} prg ${(originOffset(w.origin) & ~0xff).toString(16).padStart(5, '0')}`;
    lastWrite.set(w.address & 0x3ff, `pc ${w.pc.toString(16)} ${o}`);
  }
  taint.vramWrites.length = 0;
};
const ppu = run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } };
const parts = new Map<number, Part>();
type S = { frames: number; band: number; points: number; tile: number; pal: number; edge: number; skipped: number; firstBad: number[] };
const per = new Map<number, S>();
const nearest = (v: number, ref: number, mod: number) => ref + ((((v - ref) % mod) + mod + mod / 2) % mod) - mod / 2;
const top = TOP_ROW * 8;
const bottom = (TOP_ROW + ROWS) * 8;

for (let f = from; f <= to; f += step) {
  if (taint) for (let g = run.frame + 1; g <= f; g++) {
    run.to(g);
    drain();
  }
  run.to(f);
  const ram = run.m.ram;
  const n = ram[0x67];
  if (n > 14) continue;
  if (!parts.has(n)) parts.set(n, partOf(n));
  const p = parts.get(n)!;
  const s = per.get(n) ?? { frames: 0, band: 0, points: 0, tile: 0, pal: 0, edge: 0, skipped: 0, firstBad: [] };
  per.set(n, s);
  // Not in play: the fades, the cards, the part being built (rendering off on the field's lines, the
  // field's lines not at the camera's plane row, or the background palette all black: a new part is
  // built a column a frame while it is, STATUS §4).
  if (!(run.m.lineMask[100] & 0x08)) continue;
  if ([...run.m.ppu.palette.slice(1, 16)].every((c) => c === 0x0f)) continue;
  // The round's card (`$98` = $FF from the round's change on): a picture of its own, not the part.
  if (ram[0x98] === 0xff) continue;
  if (run.m.lineY[top] !== top || run.m.lineY[bottom - 1] !== bottom - 1) continue;
  const nt = ppu.snapshot().nametables;
  const cxRam = ram[0x2d] * 256 + ram[0xfc];
  // The camera's x as the PPU drew it: the field's most common line x nearest the RAM's.
  const xs = new Map<number, number>();
  for (let l = top; l < bottom; l++) xs.set(run.m.lineX[l] & 255, (xs.get(run.m.lineX[l] & 255) ?? 0) + 1);
  const cx = Math.min(...[...xs.keys()].map((x) => nearest(x, cxRam, 256)).sort((a, b) => Math.abs(a - cxRam) - Math.abs(b - cxRam)).slice(0, 1));
  let bad = 0;
  let points = 0;
  const grid = [...Array(ROWS)].map(() => [...Array(32)].map(() => '-'));
  const mark = (l: number, x: number, c: string) => {
    const g = grid[(l - top) >> 3];
    if (g[x >> 3] !== 'X') g[x >> 3] = c;
  };
  for (let l = top; l < bottom; l++) {
    if (!(run.m.lineMask[l] & 0x08) || run.m.lineY[l] !== l) continue;
    const ty = (l >> 3) - TOP_ROW;
    const lx = run.m.lineX[l] & 255;
    // A band the IRQ scrolls apart from the camera (round 2-2's river and skyline, STATUS §4): it shows
    // the same ring of columns at another x, so each nametable column there is the map's column the
    // ring holds under the camera (the one ≡ it mod 256 in [camera, camera + 256)); counted apart.
    const band = lx !== (cx & 255);
    if (band) s.band++;
    for (let sx = 0; sx < 256; sx += 8) {
      for (const dx of [1, 6]) {
        const x = sx - (lx & 7) + dx;
        if (x < 8 || x > 255) continue; // the left 8 px are masked (PPUMASK bit 1 clear)
        const px = (run.m.lineX[l] + x) & 511;
        const wx = band ? cx + ((((px & 255) - (cx & 255)) % 256) + 256) % 256 : cx + x;
        const mine = drawnTile(p, wx >> 3, ty);
        if (mine < 0) {
          s.skipped++;
          continue;
        }
        const at = (px >> 8) * 0x400 + (l >> 3) * 32 + ((px & 255) >> 3);
        const theirs = nt[at];
        const attr = nt[(px >> 8) * 0x400 + 0x3c0 + (l >> 5) * 8 + ((px & 255) >> 5)];
        const quarter = (attr >> (((l >> 4) & 1) * 4 + (((px & 255) >> 4) & 1) * 2)) & 3;
        points++;
        // The ring's edges: the column the camera has just uncovered is written a frame after it shows.
        const rx = band ? ((((px & 255) - (cx & 255)) % 256) + 256) % 256 : x; // where the column sits under the camera
        const edge = rx < 16 || rx > 247;
        const mq = partPalette(p, wx >> 3, ty);
        if (edge && (mine !== theirs || mq !== quarter)) {
          s.edge++;
          mark(l, x, 'e');
          continue;
        }
        if (mine !== theirs || mq !== quarter) {
          if (TAG) {
            const k = `part ${n} ${mine !== theirs ? 'tile' : 'quarter'}: ${lastWrite.get(at & 0x3ff) ?? '?'}`;
            tags.set(k, (tags.get(k) ?? 0) + 1);
          }
          bad++;
          if (mine !== theirs) {
            s.tile++;
            mark(l, x, 'X');
          } else {
            s.pal++;
            mark(l, x, 'p');
          }
        } else mark(l, x, grid[(l - top) >> 3][x >> 3] === '-' ? '.' : grid[(l - top) >> 3][x >> 3]);
      }
    }
  }
  s.frames++;
  s.points += points;
  if (bad && s.firstBad.length < 6) s.firstBad.push(f);
  if (bad && SHOW) console.log(`frame ${f} part ${n} camera ${cx} (RAM ${cxRam}): ${bad} bad\n${grid.map((g) => g.join('')).join('\n')}`);
}
for (const [n, s] of [...per].sort((a, b) => a[0] - b[0])) {
  console.log(
    `part ${String(n).padStart(2)}: ${s.frames} frames (${s.band} lines in a band scrolled apart), ${s.points} points, ${s.tile} tiles and ${s.pal} quarters differ, ${s.edge} at the edges, ` +
      `${s.skipped} outside the part; first bad frames ${s.firstBad.join(' ') || '-'}`,
  );
}
for (const [k, v] of [...tags].sort()) console.log(`  ${k}: ${v}`);
