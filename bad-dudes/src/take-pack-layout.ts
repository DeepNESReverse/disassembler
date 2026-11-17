/** Where things lie in a frame's state of out/levels/take.bin.gz (src/take-pack.ts has the layout). */
export const SIZE = 4504;
export const BANKS = 16;
/** The field's top-left on the page's map, int16 x then y. */
export const MAP = 88;
export const OAM = 96;
export const PAL = 352;
export const NT = 384;
/** The field's scroll by lines: a count, then up to 4 runs of 5 bytes — the run's first line, its
 *  nametable x (u16, 0-511) and y at line 0 (u16, 0-479). The trucks and the train have three. */
export const SCROLL = 4480;
/** The field: frame lines 0-206, the map's 13 block rows but its last line (the status bar below has its own scroll). */
export const FIELD_TOP = 0;
export const FIELD = 207;
