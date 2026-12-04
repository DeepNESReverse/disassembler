/** Where things lie in a frame's state of out/levels/take.bin.gz (src/take-pack.ts has the layout). */
export const SIZE = 4512;
export const BANKS = 16;
/** The field's top-left on the page's map, int16 x then y. */
export const MAP = 88;
export const OAM = 96;
export const PAL = 352;
export const NT = 384;
/** The field's scroll by lines: a count, then up to 6 runs of 5 bytes — the run's first line, its
 *  nametable x (u16, 0-511) and y at line 0 (u16, 0-479). */
export const SCROLL = 4480;
export const RUNS = 6;
/** The field: lines 32-239, 256 × 208 (nametable rows 4-29; above it the status bar, rows 0-3). */
export const FIELD_TOP = 32;
export const FIELD = 208;
