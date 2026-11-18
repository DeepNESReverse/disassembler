/**
 * The decoded areas against the game, tile by tile, on frames of the run (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/check.ts [step 10] [from] [to]
 *   EXAMPLES=1 : a few differing tiles per area
 *
 * The field is the screen lines drawn with the scroll of line 100 (above the status bar). For every
 * world tile wholly inside the field, the tile the PPU shows there — its nametable cell, found
 * through that line's scroll (machine.ts lineX/lineY) — is compared with the decoded one: tile
 * number and palette. The camera is `$0762:$0761`, `$0764:$0763` (world y = $0764 × 240 + $0763,
 * STATUS §4); a frame is drawn from the camera of the frame before, so the place is searched
 * around it within ±8 px. A frame where more than half the tiles differ shows something else (a
 * text screen, a fade) and is counted apart.
 */
import { Run } from './run.ts';
import { area, tileAt, type Area } from './level.ts';

const args = process.argv.slice(2).map(Number);
const step = args[0] || 10;
const from = args[1] || 520;
const to = args[2] || 97137;

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 239) for (let n = 0; n < 4; n++) nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
};

function field(): [number, number] {
  const fx = m.lineX[100];
  const fy = m.lineY[100] - 100;
  const same = (l: number) => m.lineX[l] === fx && (m.lineY[l] - l - fy) % 480 === 0;
  let a = 100;
  let b = 100;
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
  return { tile, palette };
}

function compare(a: Area, x: number, y: number, [top, bottom]: [number, number], examples?: string[]) {
  let n = 0;
  let all = 0;
  for (let ty = Math.max(0, Math.ceil((y + top) / 8)); ty * 8 - y + 7 <= bottom; ty++) {
    for (let tx = Math.max(0, Math.ceil(x / 8)); tx * 8 - x + 8 <= 256; tx++) {
      const want = tileAt(a, tx, ty);
      if (!want) continue;
      all++;
      const got = shown(tx * 8 - x + 4, ty * 8 - y + 4);
      if (got.tile !== want.tile || got.palette !== want.palette) {
        n++;
        if (examples && examples.length < 6) examples.push(`(${tx},${ty}) shown ${got.tile.toString(16)}/${got.palette} decoded ${want.tile.toString(16)}/${want.palette}`);
      }
    }
  }
  return { n, all };
}

const stats = new Map<number, { frames: number; tiles: number; off: number; apart: number; offFrames: number }>();
let prev = new Uint8Array(0x800);
run.to(from - 1);
prev = m.ram.slice();
for (let f = from; f <= to; f += step) {
  run.to(f - 1);
  prev = m.ram.slice();
  run.to(f);
  const n = prev[0x58];
  if (n !== m.ram[0x58]) continue;
  const a = area(n);
  const cx = prev[0x761] | (prev[0x762] << 8);
  const cy = prev[0x764] * 240 + prev[0x763];
  const fl = field();
  let best = { n: Infinity, all: 0, x: 0, y: 0 };
  for (let dy = -8; dy <= 8; dy++)
    for (let dx = -8; dx <= 8; dx++) {
      const r = compare(a, cx + dx, cy + dy, fl);
      if (r.n < best.n) best = { ...r, x: cx + dx, y: cy + dy };
    }
  const s = stats.get(n) ?? { frames: 0, tiles: 0, off: 0, apart: 0, offFrames: 0 };
  if (best.all === 0 || best.n * 2 > best.all) s.apart++;
  else {
    s.frames++;
    s.tiles += best.all;
    s.off += best.n;
    if (best.n) {
      s.offFrames++;
      if (process.env.EXAMPLES && s.offFrames <= 3) {
        const ex: string[] = [];
        compare(a, best.x, best.y, fl, ex);
        console.log(`area ${n} frame ${f} camera ${best.x},${best.y} (RAM ${cx},${cy}) field ${fl}: ${best.n} of ${best.all}: ${ex.join('; ')}`);
      }
    }
  }
  stats.set(n, s);
}
for (const [n, s] of [...stats].sort((p, q) => p[0] - q[0]))
  console.log(
    `area ${n}: ${s.frames} frames, ${s.tiles} tiles, ${s.off} differ (${s.offFrames} frames with any), ${s.apart} frames apart`,
  );
