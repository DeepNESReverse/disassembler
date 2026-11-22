/**
 * Every level's map drawn whole from the cartridge (level.ts) -> out/levels/<level>.png, with the
 * background's tiles and palette as the game has them in CHR-RAM at a frame of the run inside the
 * level (the game unpacks its tiles itself; `LOOK`).
 *   node --experimental-strip-types --no-warnings src/render.ts [level …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { runAt } from './state-cache.ts';
import type { Run } from './run.ts';
import { LEVELS, area, mapData, tileAt, type MapData } from './level.ts';

/** A movie frame in play on each level (STATUS §2), by level. */
export const LOOK: Record<number, number> = { 1: 3000, 2: 8000, 3: 21000, 4: 37000, 5: 44000, 6: 55000, 7: 58000 };

export interface Look {
  /** The background's pattern table (4 KB) and the palette (32 bytes). */
  chr: Uint8Array;
  palette: Uint8Array;
}

export function lookOf(run: Run): Look {
  const ppu = run.m.ppu as unknown as { ctrl: number; pattern(a: number): number; palette: Uint8Array };
  const base = ppu.ctrl & 0x10 ? 0x1000 : 0;
  const chr = new Uint8Array(0x1000);
  for (let i = 0; i < 0x1000; i++) chr[i] = ppu.pattern(base + i);
  return { chr, palette: ppu.palette.slice() };
}

export function drawMap(d: MapData, blocks: Uint8Array, look: Look, rows = d.rows) {
  const width = d.width * 32;
  const height = rows * 32;
  const pixels = new Uint32Array(width * height);
  for (let ty = 0; ty < rows * 4; ty++) {
    for (let tx = 0; tx < d.width * 4; tx++) {
      const { tile, palette } = tileAt(d, blocks, tx, ty);
      for (let y = 0; y < 8; y++) {
        const lo = look.chr[tile * 16 + y];
        const hi = look.chr[tile * 16 + y + 8];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          const index = c ? look.palette[palette * 4 + c] : look.palette[0];
          pixels[(ty * 8 + y) * width + tx * 8 + x] = NES_RGB[index & 0x3f];
        }
      }
    }
  }
  return { width, height, pixels };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv.slice(2).map(Number);
  mkdirSync('out/levels', { recursive: true });
  for (const lv of LEVELS) {
    if (want.length && !want.includes(lv.level)) continue;
    const d = mapData(lv.map, area(lv.areas[0]).width);
    if (!d.rows) {
      console.log(`level ${lv.level}: map ${lv.map} at $${d.mapAt.toString(16)} is in RAM, not drawn here`);
      continue;
    }
    const look = lookOf(runAt(LOOK[lv.level]));
    const { width, height, pixels } = drawMap(d, d.blocks, look);
    writeFileSync(`out/levels/${lv.level}.png`, encodePng(pixels, width, height, 1));
    console.log(`level ${lv.level}: map ${lv.map} $${d.mapAt.toString(16)}, ${d.width} × ${d.rows} blocks, ${width} × ${height} px`);
  }
}
