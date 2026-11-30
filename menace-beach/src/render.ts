/**
 * A level list drawn whole from the cartridge (`level.ts`): its blocks side by side, 32 px each,
 * 192 px high (nametable rows 0-23), with the CHR bank, pattern table half and palette the game
 * uses for that world — read off a frame of the run where the world is on screen.
 *   node --experimental-strip-types --no-warnings src/render.ts <list mark hex> <movie frame> <out.png>
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { BLOCK_COLUMNS, BLOCK_ROWS, block, chr, listAt } from './level.ts';
import type { Machine } from './machine.ts';

export interface Look {
  /** CHR ROM offset of the background's 4 KB pattern table. */
  patterns: number;
  /** The 16 background palette entries (NES colour indexes). */
  palette: number[];
}

/** The background's look on visible line `line` of the machine's last frame. */
export function lookOf(m: Machine, line = 120): Look {
  const ppu = m.ppu as unknown as { chrLines?: number[][]; palette: Uint8Array };
  const half = m.lineCtrl[line] & 0x10 ? 4 : 0;
  const slots = ppu.chrLines?.[line];
  const patterns = slots ? slots[half] : (m.nes.mapper as unknown as { chrAt(a: number): number }).chrAt(half * 0x400);
  return { patterns, palette: [...ppu.palette.subarray(0, 16)] };
}

/** The pixels (0xRRGGBB) of a list's blocks, `width` × 192. */
export function drawList(pointers: readonly number[], look: Look): { pixels: Uint32Array; entries: Uint8Array; width: number; height: number } {
  const width = pointers.length * BLOCK_COLUMNS * 8;
  const height = BLOCK_ROWS * 8;
  const pixels = new Uint32Array(width * height);
  /** Each pixel's palette entry, 0-15 (0 for colour 0): to colour it with another palette (water, lava). */
  const entries = new Uint8Array(width * height);
  pointers.forEach((p, bi) => {
    const b = block(p);
    for (let r = 0; r < BLOCK_ROWS; r++) {
      for (let c = 0; c < BLOCK_COLUMNS; c++) {
        const tile = b.tiles[r * BLOCK_COLUMNS + c];
        const attr = b.attributes[r >> 2];
        const quadrant = ((r >> 1) & 1) * 2 + ((c >> 1) & 1);
        const group = (attr >> (quadrant * 2)) & 3;
        const base = look.patterns + tile * 16;
        for (let y = 0; y < 8; y++) {
          const lo = chr[base + y];
          const hi = chr[base + y + 8];
          for (let x = 0; x < 8; x++) {
            const bit = 7 - x;
            const colour = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
            const index = colour ? look.palette[group * 4 + colour] : look.palette[0];
            const rgb = NES_RGB[index & 0x3f];
            const px = bi * 32 + c * 8 + x;
            const py = r * 8 + y;
            pixels[py * width + px] = rgb;
            entries[py * width + px] = colour ? group * 4 + colour : 0;
          }
        }
      }
    }
  });
  return { pixels, entries, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [markText, frameText, out] = process.argv.slice(2);
  const { Run } = await import('./run.ts');
  const run = new Run();
  run.to(Number(frameText));
  const look = lookOf(run.m);
  const { pixels, width, height } = drawList(listAt(parseInt(markText, 16)), look);
  writeFileSync(out, encodePng(pixels, width, height, 1));
  console.log(`${width}×${height}, patterns at CHR $${look.patterns.toString(16)}, palette ${look.palette.map((v) => v.toString(16)).join(' ')}`);
}
