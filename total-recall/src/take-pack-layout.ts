/** Where things lie in a frame's state of out/levels/take.bin.gz (src/take-pack.ts has the layout). */
/** 0 the page level, 1 shown, 2-5 the field's first line on the level's map (int16 x, y), 6 PPUCTRL,
 *  7 PPUMASK, 8 the field's first line. */
export const MAP = 2;
/** The field's scroll by lines: a count, then up to 6 runs of 5 bytes — the run's first line, its
 *  nametable x (u16, 0-511) and y at line 0 (u16, 0-239). */
export const SCROLL = 16;
export const RUNS = 6;
export const OAM = 48;
export const PAL = 304;
/** The two nametables (vertical mirroring: side by side), 1 KB each. */
export const NT = 336;
/** The 8 KB of CHR RAM (the game unpacks its tiles there, level.ts). */
export const CHR = 2384;
export const SIZE = 10576;
/** The field: lines 39-239, under the status bar's split (STATUS §4). */
export const TOP = 39;
export const LAST = 239;
