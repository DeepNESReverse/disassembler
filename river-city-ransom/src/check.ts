/**
 * The decoded areas (level.ts) against the game, frame by frame along the run: on every `step`-th
 * frame in play, every line the PPU drew from the field's plane rows (4-23) is sampled at two points of
 * every tile it crosses (x + 1 and x + 6), and the nametable's tile and attribute quarter there are
 * compared with the area's tile and quarter at the same place of the world.
 *
 * The plane is the two nametables side by side (vertical mirroring); the world's x = the line's plane x
 * read as the nearest value to the camera `$DC:$DD` + the screen x; its y = the plane's (no vertical
 * scroll). Lines whose x is not the camera's (the HUD's, the status bar's) are not compared.
 *   node --experimental-strip-types --no-warnings src/check.ts [step, 10] [from] [to]
 * SHOW=1 prints a grid per bad frame; TAG=1 counts mismatches by the code and ROM bank that wrote them.
 */
import { Run } from './run.ts';
import { field, type Field } from './level.ts';
import { Taint, originOffset } from './taint.ts';

const step = Number(process.argv[2] ?? 10);
const SHOW = !!process.env.SHOW;
const from = Number(process.argv[3] ?? 470); // play starts on frame 461 ($14 = 1); before it the title
const to = Number(process.argv[4] ?? 18898);
const run = new Run();
const TAG = !!process.env.TAG;
const taint = TAG ? new Taint(run.m) : null;
const lastWrite = new Map<number, string>();
const tags = new Map<string, number>();
const drain = () => {
  if (!taint) return;
  for (const w of taint.vramWrites) {
    const o = w.origin >= 0 ? `prg ${(originOffset(w.origin) & ~0xff).toString(16).padStart(5, '0')}` : 'not from the ROM';
    lastWrite.set(w.address & 0xfff, `${o} pc ${w.pc.toString(16)}`);
  }
  taint.vramWrites.length = 0;
};
// The screens `$C705` unpacked last (A on entry = the screen number, level.ts): a shop's or the menu's
// screen over the area's (Flatirons Mall's shoe shop, $37, and the belongings menu, $40, on the run)
// is counted apart, not compared.
let otherScreen = false;
{
  const exec = run.m.hooks.exec;
  run.m.hooks.exec = (pc) => {
    exec?.(pc);
    if (pc === 0xc705) {
      const n = (run.m.nes.cpu as unknown as { a: number }).a;
      const own = run.m.ram[0x42] < 0x23 ? field(run.m.ram[0x42]).screenNumbers : [];
      otherScreen = !own.includes(n);
    }
    // The column builder filling a column: a column area is drawn again.
    if (pc === 0xc2c3) otherScreen = false;
  };
}
const ppu = run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } };
const fields = new Map<number, Field>();
type Stat = { other: number; frames: number; points: number; tile: number; pal: number; edge: number; outside: number; firstBad: number[] };
const per = new Map<number, Stat>();
const nearest = (v: number, ref: number, mod: number) => ref + ((((v - ref) % mod) + mod + mod / 2) % mod) - mod / 2;

for (let f = from; f <= to; f += step) {
  if (taint) for (let g = run.frame + 1; g <= f; g++) {
    run.to(g);
    drain();
  }
  run.to(f);
  const ram = run.m.ram;
  const area = ram[0x42];
  if (area >= 0x23) continue;
  if (!fields.has(area)) fields.set(area, field(area));
  const m = fields.get(area)!;
  const s = per.get(area) ?? { other: 0, frames: 0, points: 0, tile: 0, pal: 0, edge: 0, outside: 0, firstBad: [] };
  per.set(area, s);
  if (!(run.m.lineMask[100] & 0x08)) continue;
  if (otherScreen) {
    s.other++;
    continue;
  }
  const nt = ppu.snapshot().nametables;
  const camRam = ram[0xdc] | (ram[0xdd] << 8);
  // The field's x: the plane x most lines 40-150 are drawn with.
  const xs = new Map<number, number>();
  for (let l = 40; l < 150; l++) xs.set(run.m.lineX[l] & 511, (xs.get(run.m.lineX[l] & 511) ?? 0) + 1);
  const planeX = [...xs].sort((a, b) => b[1] - a[1])[0][0];
  const cam = nearest(planeX, camRam, 512);
  let bad = 0;
  let points = 0;
  const grid = [...Array(30)].map(() => [...Array(32)].map(() => '-'));
  const mark = (l: number, x: number, c: string) => {
    const g = grid[l >> 3];
    if (g[x >> 3] !== 'X') g[x >> 3] = c;
  };
  for (let l = 0; l < 240; l++) {
    if (!(run.m.lineMask[l] & 0x08) || (run.m.lineX[l] & 511) !== planeX) continue;
    const py = run.m.lineY[l] % 240;
    const row = py >> 3;
    if (row < m.rowFrom || row >= m.rowTo) continue;
    for (let sx = 0; sx < 256; sx += 8) {
      for (const dx of [1, 6]) {
        const x = sx - (planeX & 7) + dx;
        if (x < 0 || x > 255) continue;
        const px = (planeX + x) & 511;
        const wx = cam + x;
        if (wx < 0 || wx >= m.width) {
          s.outside++;
          continue;
        }
        const i = row * m.cols + (wx >> 3);
        const page = px & 256 ? 0x400 : 0;
        const theirs = nt[page + row * 32 + ((px & 255) >> 3)];
        const attr = nt[page + 0x3c0 + (row >> 2) * 8 + ((px & 255) >> 5)];
        const quarter = (attr >> (((row >> 1) & 1) * 4 + ((px >> 4) & 1) * 2)) & 3;
        points++;
        const ok = m.tiles[i] === theirs && m.quarters[i] === quarter;
        // The column just uncovered is written a frame after it shows (the builder's buffer).
        if (!ok && (x < 16 || x > 239)) {
          s.edge++;
          mark(l, x, 'e');
          continue;
        }
        if (m.tiles[i] !== theirs) {
          if (TAG) {
            const k = `area ${area.toString(16)}: ${lastWrite.get((page + row * 32 + ((px & 255) >> 3)) & 0xfff) ?? '?'}`;
            tags.set(k, (tags.get(k) ?? 0) + 1);
          }
          s.tile++;
          bad++;
          mark(l, x, 'X');
        } else if (m.quarters[i] !== quarter) {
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
  if (bad && SHOW) console.log(`frame ${f} area ${area.toString(16)} camera ${cam} (RAM ${camRam}): ${bad} bad\n${grid.map((g) => g.join('')).join('\n')}`);
}
for (const [area, s] of [...per].sort((a, b) => a[0] - b[0])) {
  console.log(
    `area ${area.toString(16).padStart(2)}: ${s.frames} frames, ${s.points} points, ${s.tile} tiles and ${s.pal} quarters differ, ` +
      `${s.edge} at the edges, ${s.outside} outside the area, ${s.other} frames on a shop's or the menu's screen; first bad frames ${s.firstBad.join(' ') || '-'}`,
  );
}
for (const [k, n] of [...tags].sort()) console.log(`  ${k}: ${n}`);
