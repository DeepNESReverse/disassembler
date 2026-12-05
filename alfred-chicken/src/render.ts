/**
 * A level drawn whole from the cartridge (level.ts): every metatile of its map, with the tiles of
 * the CHR RAM and the background palette the game itself loaded for it (load-level.ts).
 * `collected` draws the pickups as taken (metatile 0, `$DBB7`); default: as the level starts.
 */
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { cell, type Level, metatile } from './level.ts';

export interface Gfx {
  /** 8 KB of pattern tables (the PPU's snapshot). */
  chr: Uint8Array;
  /** 32 bytes at $3F00. */
  palette: Uint8Array;
  /** The background's pattern table ($2000 bit 4). */
  bgBase: number;
}

export function drawTile(out: Uint32Array, stride: number, x0: number, y0: number, g: Gfx, tile: number, pal: number) {
  const base = g.bgBase + tile * 16;
  for (let y = 0; y < 8; y++) {
    const lo = g.chr[base + y];
    const hi = g.chr[base + y + 8];
    for (let x = 0; x < 8; x++) {
      const c = (((hi >> (7 - x)) & 1) << 1) | ((lo >> (7 - x)) & 1);
      const idx = c ? g.palette[pal * 4 + c] : g.palette[0];
      out[(y0 + y) * stride + x0 + x] = NES_RGB[idx & 0x3f];
    }
  }
}

/** The level's whole picture, `width·16` × `height·16`, 0xRRGGBB a pixel. */
export function renderLevel(l: Level, g: Gfx, collected = false) {
  const W = l.width * 16;
  const H = l.height * 16;
  const out = new Uint32Array(W * H);
  for (let my = 0; my < l.height; my++)
    for (let mx = 0; mx < l.width; mx++) {
      const { tiles, palette } = metatile(l, cell(l, mx, my), collected);
      tiles.forEach((t, i) => drawTile(out, W, mx * 16 + (i & 1) * 8, my * 16 + (i >> 1) * 8, g, t, palette));
    }
  return { pixels: out, w: W, h: H };
}
