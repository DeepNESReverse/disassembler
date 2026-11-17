/**
 * Every level drawn whole from the cartridge (level.ts) -> out/levels/<level>.png, with the
 * background CHR banks the PPU reads on line 100 and the palette, both at a frame of the TAS inside
 * the level (`LOOK`).
 *   node --experimental-strip-types --no-warnings src/render.ts [level …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { LEVELS, level, screenAt, tileAt } from './level.ts';

/** A movie frame inside each level, in play. */
/** A frame of the run inside each map (level.ts: 0-6 the levels, 7 level 7's corridor). */
export const LOOK = [1700, 3000, 11000, 16000, 20000, 35000, 41000, 45500];
/** A frame for the screens with tile tables of their own (map 7's helicopter, level.ts): its banks and palette. */
export const OWN_LOOK: Record<number, number> = { 7: 47950 };

export interface Look {
  /** The CHR ROM offset of each of the background's 1 KB slots. */
  slots: number[];
  palette: Uint8Array;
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

export function drawLevel(n: number, look: Look, chr: Uint8Array, own?: Look) {
  const base = look;
  const l = level(n);
  const { width, height } = l;
  const pixels = new Uint32Array(width * height).fill(0x1000000);
  for (let ty = 0; ty < height / 8; ty++) {
    for (let tx = 0; tx < width / 8; tx++) {
      const t = tileAt(l, tx, ty);
      if (!t) continue;
      const look = own && screenAt(l, tx * 8, ty * 8)?.tiles !== undefined ? own : base;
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
  const list = wanted.length ? wanted : [...Array(LEVELS + 1).keys()];
  mkdirSync('out/levels', { recursive: true });
  const run = new Run();
  for (const n of [...list].sort((p, q) => LOOK[p] - LOOK[q])) {
    const look = lookAt(run, LOOK[n]);
    const own = OWN_LOOK[n] ? lookAt(run, OWN_LOOK[n], 40) : undefined;
    const { pixels, width, height } = drawLevel(n, look, run.m.cart.chr, own);
    writeFileSync(`out/levels/${n}.png`, encodePng(pixels, width, height, 1));
    const l = level(n);
    console.log(`level ${n}: ${l.screens.length} screens, ${width}x${height}, tiles prg ${l.tiles.toString(16)}, slots ${look.slots.map((s) => s.toString(16)).join(' ')}`);
  }
}
