/**
 * Every scene drawn whole from the cartridge (level.ts) -> out/levels/<scene>.png, each screen
 * column with its palette and each tile row with its CHR banks as the game shows them there
 * (out/levels/looks.json, src/looks.ts).
 *   node --experimental-strip-types --no-warnings src/render.ts [scene …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { readFileSync } from 'node:fs';
import { Run } from './run.ts';
import { SCENES, scene, tileAt, type Scene } from './level.ts';
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

/** Per scene, per screen column: the palette and the slots of each map tile row (src/looks.ts). */
export type Looks = Record<number, Record<number, { palette: number[]; rows: Record<number, number[]> }>>;
export const readLooks = (): Looks => JSON.parse(readFileSync(new URL('../out/levels/looks.json', import.meta.url), 'utf8'));
/** Per scene, the grid's screens the field ever showed (src/looks.ts). */
export const readSeen = (): Record<number, number[]> => JSON.parse(readFileSync(new URL('../out/levels/seen.json', import.meta.url), 'utf8'));
/** The map's width: up to the last screen column the field showed. */
export const mapWidth = (s: Scene, seen: number[]) => (Math.max(...seen.map((i) => i % s.cols)) + 1) * 256;

/** A movie frame inside each scene, in play (src/experiments/capture-camera.ts' spans). */
export const LOOK = [3000, 6500, 10000, 20000, 28000, 37000, 45000, 50000, 58000, 70000, 85000, 95000];

export interface Look {
  /** The CHR ROM offset of each of the background's 1 KB slots. */
  slots: number[];
  palette: Uint8Array;
}

/** The background's banks and palette at movie frame `f` (a Run that is not past it yet). */
export function lookAt(run: Run, f: number, line = 140): Look {
  const m = run.m;
  const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number };
  let slots: number[] = [];
  const scanline = ppu.scanline.bind(ppu);
  ppu.scanline = (l) => {
    scanline(l);
    if (l === line) {
      const base = ppu.ctrl & 0x10 ? 0x1000 : 0;
      slots = [0, 1, 2, 3].map((i) => m.nes.mapper.chrAt!(base + i * 0x400));
    }
  };
  run.to(f);
  ppu.scanline = scanline;
  return { slots, palette: m.ppu.palette.slice() };
}

export function drawScene(s: Scene, looks: Looks[number], chr: Uint8Array, seen: number[]) {
  const width = mapWidth(s, seen);
  const { height } = s;
  const shown = new Set(seen);
  const pixels = new Uint32Array(width * height).fill(0x1000000);
  for (let ty = 0; ty < height / 8; ty++) {
    for (let tx = 0; tx < width / 8; tx++) {
      // A screen of the list the field never showed is left out (src/looks.ts' seen.json).
      if (!shown.has(Math.floor(ty / 24) * s.cols + (tx >> 5))) continue;
      const t = tileAt(s, tx, ty);
      if (!t) continue;
      const col = looks[tx >> 5];
      // A row the view never showed in this column (above or below it): the nearest row's banks.
      const near = Object.keys(col.rows).map(Number).reduce((a, b) => (Math.abs(b - ty) < Math.abs(a - ty) ? b : a));
      const look = { slots: col.rows[ty] ?? col.rows[near], palette: col.palette };
      const at = look.slots[t.tile >> 6] + (t.tile & 63) * 16;
      for (let y = 0; y < 8; y++) {
        const lo = chr[at + y];
        const hi = chr[at + y + 8];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          const index = c === 0 ? look.palette[0] : look.palette[t.palette * 4 + c];
          pixels[(ty * 8 + y) * width + tx * 8 + x] = NES_RGB[index & 0x3f];
        }
      }
    }
  }
  return { pixels, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const wanted = process.argv.slice(2).map(Number);
  const list = wanted.length ? wanted : [...Array(SCENES).keys()];
  mkdirSync('out/levels', { recursive: true });
  const looks = readLooks();
  const seen = readSeen();
  const chr = parseRom(romFile()).chr;
  for (const n of list) {
    const s = scene(n);
    const { pixels, width, height } = drawScene(s, looks[n], chr, seen[n]);
    writeFileSync(`out/levels/${n}.png`, encodePng(pixels, width, height, 1));
    console.log(`scene ${n}: ${s.cols} × ${s.rows} screens, ${width}x${height}`);
  }
}
