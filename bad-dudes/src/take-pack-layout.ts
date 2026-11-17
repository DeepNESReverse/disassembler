/** Where things lie in a frame's state of out/levels/take.bin.gz (src/take-pack.ts has the layout). */
export const SIZE = 4480;
export const BANKS = 16;
/** The field's top-left on the page's map, int16 x then y. */
export const MAP = 88;
export const OAM = 96;
export const PAL = 352;
export const NT = 384;
/** The field: frame lines 0-206, the map's 13 block rows but its last line (the status bar below has its own scroll). */
export const FIELD_TOP = 0;
export const FIELD = 207;
