/**
 * A new layout for a screen whose nametable is a raw rectangle in ROM (STATUS §40): the picture's old cells are
 * cleared and a block of cells is given tiles of its own — every tile number the rest of the screen does not
 * use — so a photo fills a whole rectangle instead of the old picture's outline. Sprites inside the block stay
 * (their tiles repainted with it); the picture's other sprites are blanked.
 */
import { attrOf, bgTile, spriteTiles, type Screen } from './screen.ts';

export interface Rect {
  /** Offset in the ROM file of the rectangle's first tile number (after its width/height bytes). */
  rom: number;
  col: number; row: number; w: number; h: number;
}
export interface Block { col: number; row: number; w: number; h: number }
/** A part of the screen in pixels (x1, y1 not included). */
export interface Area { x0: number; y0: number; x1: number; y1: number }

export interface Layout {
  screen: Screen;
  /** The rectangle's new bytes (w x h). */
  bytes: number[];
  /** OAM indexes of the picture's sprites to blank (their tiles all transparent). */
  blank: number[];
  /** OAM indexes of the sprites inside the block (repainted with it). */
  inside: number[];
  free: number;
}

/**
 * `picture`: the background palettes of the old picture (its cells are cleared and their tiles freed);
 * `spritePalettes`: the picture's sprites (blanked, or kept inside the block).
 */
export function relayout(sc: Screen, rect: Rect, block: Block, picture: number[], spritePalettes: number[], keepSprites = true): Layout {
  const nt = sc.nametable.slice();
  const inRect = (tx: number, ty: number) => tx >= rect.col && tx < rect.col + rect.w && ty >= rect.row && ty < rect.row + rect.h;
  const isPicture = (tx: number, ty: number) => inRect(tx, ty) && picture.includes(attrOf(nt, tx, ty));
  // Tiles (by their place in CHR) the rest of the screen needs: cells outside the picture, and sprites' tiles.
  const keep = new Set<number>([bgTile(sc, 0)]);
  for (let ty = 0; ty < 30; ty++) for (let tx = 0; tx < 32; tx++) if (!isPicture(tx, ty)) keep.add(bgTile(sc, nt[ty * 32 + tx]));
  for (let n = 0; n < 64; n++) if (sc.oam[n * 4] < 0xef) for (const a of spriteTiles(sc, sc.oam[n * 4 + 1])) keep.add(a);
  const free: number[] = [];
  for (let t = 1; t < 256; t++) if (!keep.has(bgTile(sc, t))) free.push(t);
  const cells = block.w * block.h;
  if (free.length < cells) throw new Error(`block ${block.w}x${block.h} needs ${cells} tiles, ${free.length} are free`);
  for (let ty = rect.row; ty < rect.row + rect.h; ty++) for (let tx = rect.col; tx < rect.col + rect.w; tx++) if (isPicture(tx, ty)) nt[ty * 32 + tx] = 0;
  let k = 0;
  for (let ty = block.row; ty < block.row + block.h; ty++) for (let tx = block.col; tx < block.col + block.w; tx++) nt[ty * 32 + tx] = free[k++];
  const bytes: number[] = [];
  for (let ty = rect.row; ty < rect.row + rect.h; ty++) for (let tx = rect.col; tx < rect.col + rect.w; tx++) bytes.push(nt[ty * 32 + tx]);
  // The picture's sprites: inside the block they stay, elsewhere they are blanked.
  const tall = (sc.ctrl & 0x20) !== 0, h = tall ? 16 : 8;
  const x0 = block.col * 8, y0 = block.row * 8, x1 = x0 + block.w * 8, y1 = y0 + block.h * 8;
  const blank: number[] = [], inside: number[] = [];
  for (let n = 0; n < 64; n++) {
    const y = sc.oam[n * 4] + 1, a = sc.oam[n * 4 + 2], x = sc.oam[n * 4 + 3];
    if (y >= 0xf0 || !spritePalettes.includes(a & 3)) continue;
    if (keepSprites && x >= x0 && x + 8 <= x1 && y >= y0 && y + h <= y1) inside.push(n); else blank.push(n);
  }
  return { screen: { ...sc, nametable: nt }, bytes, blank, inside, free: free.length };
}

/**
 * Holes filled: blank cells (tile 0) and cells of a shared tile in the rectangle whose zone is one of the picture's palettes get tiles of
 * their own — `free` tile numbers, nearest to `centre` (x, y in pixels) first — so the photo may cover them too.
 * `free`: tile numbers no other screen of the game shows (src/experiments/chr-tile-use.ts over the whole run).
 */
export function fillHoles(sc: Screen, rect: Rect, picture: number[], free: number[], centre: [number, number], max = Infinity, area?: Area) {
  const nt = sc.nametable.slice();
  // Holes: blank cells, and cells whose tile other cells use too (it cannot be painted for one of them).
  const uses = new Map<number, number>();
  for (let i = 0; i < 960; i++) uses.set(nt[i], (uses.get(nt[i]) ?? 0) + 1);
  const holes: [number, number][] = [];
  for (let ty = rect.row; ty < rect.row + rect.h; ty++) for (let tx = rect.col; tx < rect.col + rect.w; tx++) {
    const t = nt[ty * 32 + tx];
    if (area && !(tx * 8 >= area.x0 && tx * 8 < area.x1 && ty * 8 >= area.y0 && ty * 8 < area.y1)) continue;
    if ((t === 0 || (uses.get(t) ?? 0) > 1) && picture.includes(attrOf(nt, tx, ty))) holes.push([tx, ty]);
  }
  holes.sort((a, b) => Math.hypot(a[0] * 8 + 4 - centre[0], a[1] * 8 + 4 - centre[1]) - Math.hypot(b[0] * 8 + 4 - centre[0], b[1] * 8 + 4 - centre[1]));
  const n = Math.min(holes.length, free.length, max);
  holes.slice(0, n).forEach(([tx, ty], i) => { nt[ty * 32 + tx] = free[i]; });
  const bytes: number[] = [];
  for (let ty = rect.row; ty < rect.row + rect.h; ty++) for (let tx = rect.col; tx < rect.col + rect.w; tx++) bytes.push(nt[ty * 32 + tx]);
  return { screen: { ...sc, nametable: nt }, bytes, filled: n, holes: holes.length };
}

/**
 * A new layout by a list of cells (best first, e.g. by how much of each the photo covers): the old picture's cells
 * cleared, then as many of the listed cells as there are free tile numbers given tiles of their own; the picture's
 * sprites blanked. Cells outside the rectangle or in another palette's zone are skipped.
 */
export function relayoutCells(sc: Screen, rect: Rect, cells: [number, number][], picture: number[], spritePalettes: number[]): Layout {
  const base = relayout(sc, rect, { col: rect.col, row: rect.row, w: 0, h: 0 }, picture, spritePalettes, false);
  const nt = base.screen.nametable.slice();
  // The free tile numbers: those the cleared screen does not use (relayout's own count).
  const used = new Set<number>(); for (let i = 0; i < 960; i++) used.add(bgTile(sc, nt[i]));
  for (let n = 0; n < 64; n++) if (sc.oam[n * 4] < 0xef && !base.blank.includes(n)) for (const a of spriteTiles(sc, sc.oam[n * 4 + 1])) used.add(a);
  const free: number[] = []; for (let t = 1; t < 256; t++) if (!used.has(bgTile(sc, t))) free.push(t);
  let k = 0;
  for (const [tx, ty] of cells) {
    if (k >= free.length) break;
    if (tx < rect.col || tx >= rect.col + rect.w || ty < rect.row || ty >= rect.row + rect.h) continue;
    if (!picture.includes(attrOf(nt, tx, ty)) || nt[ty * 32 + tx] !== 0) continue;
    nt[ty * 32 + tx] = free[k++];
  }
  const bytes: number[] = [];
  for (let ty = rect.row; ty < rect.row + rect.h; ty++) for (let tx = rect.col; tx < rect.col + rect.w; tx++) bytes.push(nt[ty * 32 + tx]);
  return { screen: { ...sc, nametable: nt }, bytes, blank: base.blank, inside: [], free: free.length };
}

/** Terminator 2's title: the head's rectangle (24 x 20 at column 2, row 7; `$BAF7` in PRG bank 5, after 18 14). */
export const T2_TITLE_RECT: Rect = { rom: 16 + 5 * 0x2000 + 0x1af7, col: 2, row: 7, w: 24, h: 20 };
/** The hand: 25 x 20 at column 2, row 1; `$AE82` in PRG bank 5, after 19 14. */
export const T2_HAND_RECT: Rect = { rom: 16 + 5 * 0x2000 + 0x0e82, col: 2, row: 1, w: 25, h: 20 };
