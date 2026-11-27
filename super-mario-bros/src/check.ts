/**
 * The areas the game's own parser builds (level.ts) against the game, tile by tile, on every frame
 * of the TAS (STATUS §7).
 *   node --experimental-strip-types --no-warnings src/check.ts [step] [--from F] [--to F] [--list]
 *
 * The camera is the page `$071A` and x `$071C` (the screen's left edge in the area, in pixels):
 * on each frame it must fall on the PPU's own scroll — line 120's x in the 512-px nametable plane
 * (machine.ts lineX) is the camera mod 512 — or the frame is counted as "scroll off". Then for every
 * tile wholly on screen below the status bar (tile rows 4-29), the tile the PPU shows (its
 * nametable cell at line 239) and its palette (the attribute byte) are compared with the area's
 * column at that x; a tile that differs where the block buffer `$0500` (as the frame starts) holds
 * another metatile than the area is the game's own change (a block hit, a brick broken, a coin
 * taken) and is counted as `played`. The area is `$0750`, built for the world `$075F`. A frame where more than half
 * the tiles differ shows something else (the world card, a black screen) and is counted apart.
 * `--list` prints every frame with a difference and the first cells.
 */
import { Run } from './run.ts';
import { area, chr, cpu, tileAt, type Area } from './level.ts';

/** A background tile of colour 0 alone. */
const blank = (t: number) => chr.subarray(0x1000 + t * 16, 0x1010 + t * 16).every((b) => b === 0);

const args = process.argv.slice(2);
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const step = Number(args[0]) > 0 ? Number(args[0]) : 1;
const from = opt('--from', 1);
const to = opt('--to', 67117);
const list = args.includes('--list');

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x800);
const scanline = ppu.scanline.bind(ppu);
// A frame's picture is drawn with the scroll the previous frame's NMI set: the camera, the area and
// the world are read as the frame starts (line 0).
/** The block buffer as the frame starts: 2 pages of 13 rows × 16 columns (STATUS §7). */
const blocks = new Uint8Array(0xd0 * 2);
let at0 = { camera: 0, area: 0, world: 0, level: 0 };
// `$0750` is where the next pipe leads, set as the player passes its marker: the area on screen is
// the one `$9C22` read last.
let loaded = 0;
// A castle's loop (`$C08C`, the player on the wrong path) takes the player, the camera and the
// parser 4 pages back and reads the area again from the loop's start: from then on the screen is
// the area 1024 px further on than the camera says.
let loops = 0;
m.hooks.exec = (p) => {
  if (p === 0x9c22) {
    loaded = m.ram[0x750] & 0x7f;
    loops = 0;
  }
  if (p === 0xc08c) loops++;
};
// Every nametable cell's last writer: the NMI's `$8EBB` copies VRAM buffers through `($00)` — the
// column renderer's is `$0341` (`$88AE`), the game's other changes (a block hit, a lift's rope) go
// through `$0300`. `fromColumns[cell]` is 1 when the column renderer wrote it last.
const fromColumns = new Uint8Array(0x800);
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  pc = p;
  exec?.(p);
};
m.hooks.write = (a) => {
  if (a !== 0x2007) return;
  const at = m.vramAddress;
  if (at < 0x2000 || at >= 0x3000) return;
  const cell = (ppu.bank((at >> 10) & 3) === ppu.bank(0) ? 0 : 0x400) + (at & 0x3ff);
  fromColumns[cell] = pc === 0x8ebb && (m.ram[0] | (m.ram[1] << 8)) === 0x0341 ? 1 : 0;
};
const writerShown = new Uint8Array(0x800);
ppu.scanline = (line) => {
  if (line === 0) {
    at0 = { camera: m.ram[0x71a] * 256 + m.ram[0x71c] + loops * 1024, area: loaded, world: m.ram[0x75f], level: m.ram[0x75c] };
    blocks.set(m.ram.subarray(0x500, 0x5d0));
  }
  scanline(line);
  if (line === 239) {
    for (let n = 0; n < 2; n++) nt.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), n * 0x400);
    writerShown.set(fromColumns);
  }
};

const built = new Map<string, Area>();
function areaOf(byte: number, world: number): Area {
  const key = `${byte}:${world}`;
  if (!built.has(key)) built.set(key, area(byte, { world }));
  return built.get(key)!;
}

/** The tile and palette the PPU shows at plane tile (px / 8, ty). */
function shown(tx: number, ty: number) {
  const page = (tx >> 5) & 1;
  const x = tx & 31;
  const base = page * 0x400;
  const tile = nt[base + ty * 32 + x];
  const attr = nt[base + 0x3c0 + (ty >> 2) * 8 + (x >> 2)];
  const shift = ((ty & 2) << 1) | (x & 2);
  return { tile, palette: (attr >> shift) & 3 };
}

const totals = { frames: 0, clean: 0, tiles: 0, bad: 0, played: 0, other: 0, scrollOff: 0, notByColumns: 0 };
/** The block buffer's metatile at area tile (ax, ty). */
/** The buffer keeps a metatile only from `$9504[its palette]` up (`$10 $51 $88 $C0`: what can be
 * stood on or hit), else 0 (`$94EE`). */
const solid = (v: number) => (v >= cpu(0x9504 + (v >> 6)) ? v : 0);
const blockAt = (ax: number, ty: number) => blocks[((ax >> 5) & 1) * 0xd0 + ((ty >> 1) - 2) * 16 + ((ax >> 1) & 15)];
const badByArea = new Map<string, number>();
run.to(from - 1);
for (let f = from; f <= to; f += step) {
  run.to(f);
  if (m.ram[0x770] !== 1 || m.ram[0x772] !== 3) continue; // in play, its area built
  totals.frames++;
  const camera = at0.camera;
  if ((camera & 511) !== m.lineX[120]) {
    totals.scrollOff++;
    if (list) console.log(`frame ${f}: camera ${camera} (mod 512 ${camera & 511}) but line 120 at ${m.lineX[120]}`);
    continue;
  }
  const a = areaOf(at0.area, at0.world);
  let n = 0;
  let played = 0;
  const bad: string[] = [];
  for (let ty = 4; ty < 30; ty++) {
    for (let sx = (8 - (camera & 7)) & 7; sx + 8 <= 256; sx += 8) {
      const ax = (camera + sx) >> 3;
      const want = tileAt(a, ax, ty);
      const got = shown(ax & 63, ty);
      n++;
      if (!writerShown[(((ax & 63) >> 5) & 1) * 0x400 + ty * 32 + (ax & 31)]) totals.notByColumns++;
      // A palette on a tile of colour 0 alone is not seen (3-1, 8-1: the attribute a hit block left).
      const seenPalette = want.palette === got.palette || blank(got.tile);
      if (want.tile !== got.tile || !seenPalette) {
        // The game changed the block here (hit, broken, taken): its block buffer differs from the area.
        // …or the cell (or its attribute) was last written by something else than the column
        // renderer (a lift's rope, 3-3 4-3 6-3).
        const px = ax & 63;
        const page = ((px >> 5) & 1) * 0x400;
        const byGame =
          !writerShown[page + ty * 32 + (px & 31)] || !writerShown[page + 0x3c0 + (ty >> 2) * 8 + ((px & 31) >> 2)];
        if (byGame || blockAt(ax, ty) !== solid(a.columns[ax >> 1][(ty >> 1) - 2])) {
          played++;
          continue;
        }
        bad.push(`${ax},${ty}:${got.tile.toString(16)}/${want.tile.toString(16)}p${got.palette}/${want.palette}`);
      }
    }
  }
  if (bad.length > n / 2) {
    totals.other++;
    continue;
  }
  totals.tiles += n;
  totals.bad += bad.length;
  totals.played += played;
  if (!bad.length) totals.clean++;
  else {
    const k = `$${at0.area.toString(16)} (${at0.world + 1}-${at0.level + 1})`;
    badByArea.set(k, (badByArea.get(k) ?? 0) + 1);
    if (list) console.log(`frame ${f} area ${k} camera ${camera}: ${bad.length} tiles  ${bad.slice(0, 8).join(' ')}`);
  }
}
console.log(totals);
console.log('frames with differences, by area:', Object.fromEntries(badByArea));
