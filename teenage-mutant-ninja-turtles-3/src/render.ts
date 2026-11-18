/**
 * Every area drawn whole from the cartridge (level.ts) -> out/levels/<area>.png, with the
 * background CHR banks the PPU reads on line `LINE` and the palette, both at a frame of the run
 * inside the area (`LOOK`).
 *   node --experimental-strip-types --no-warnings src/render.ts [area …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { area, tileAt } from './level.ts';
import { lookFor } from './looks.ts';
import { seen } from './seen.ts';

/** A movie frame inside each area (`$0058`), in play. */
export const LOOK: Record<number, number> = {
  0: 1500, 1: 10000, 2: 15000, 3: 22000, 4: 30000, 5: 38500, 6: 44000, 7: 51000,
  8: 57000, 9: 65000, 10: 69000, 11: 75000, 12: 82000, 13: 90000, 14: 96500,
};

export interface Look {
  /** The CHR ROM offset of each of the background's 1 KB slots. */
  slots: number[];
  palette: ArrayLike<number>;
}

/** The background's banks and palette at movie frame `f` (a Run that is not past it yet). */
export function lookAt(run: Run, f: number, line = 100): Look {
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

/**
 * Area n drawn; each tile column with the look the run had with it mid-screen (looks.ts), or with
 * one `look` for all. `whole`: every screen of the grid; else only the tiles the run shows
 * (seen.ts), in their box, the rest clear.
 */
export function drawArea(n: number, chr: Uint8Array, look?: Look, whole = false) {
  const a = area(n);
  const box = whole ? { x: 0, y: 0, w: a.columns * 256, h: a.rows * 240, rows: null } : seen()[n];
  const width = box.w;
  const height = box.h;
  const pixels = new Uint32Array(width * height).fill(0x1000000);
  for (let ty = 0; ty < height / 8; ty++) {
    for (let tx = 0; tx < width / 8; tx++) {
      if (box.rows && box.rows[ty][tx] !== '#') continue;
      const t = tileAt(a, tx + box.x / 8, ty + box.y / 8);
      if (!t) continue;
      const lk = look ?? lookFor(n, box.x + tx * 8);
      const at = lk.slots[t.tile >> 6] + (t.tile & 63) * 16;
      for (let y = 0; y < 8; y++) {
        const lo = chr[at + y];
        const hi = chr[at + y + 8];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          const index = c === 0 ? lk.palette[0] : lk.palette[t.palette * 4 + c];
          pixels[(ty * 8 + y) * width + tx * 8 + x] = NES_RGB[index & 0x3f];
        }
      }
    }
  }
  return { pixels, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // WHOLE=1: every screen of each area's grid -> out/levels/whole/<area>.png.
  const whole = !!process.env.WHOLE;
  const wanted = process.argv.slice(2).map(Number);
  const list = wanted.length ? wanted : Object.keys(LOOK).map(Number);
  const dir = whole ? 'out/levels/whole' : 'out/levels';
  mkdirSync(dir, { recursive: true });
  const chr = new Run().m.cart.chr;
  for (const n of list) {
    const { pixels, width, height } = drawArea(n, chr, undefined, whole);
    writeFileSync(`${dir}/${String(n).padStart(2, '0')}.png`, encodePng(pixels, width, height, 1));
    console.log(`area ${n}: ${width}x${height}`);
  }
}
