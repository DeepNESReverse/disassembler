/**
 * Where things lie in a frame's state of out/levels/take.bin.gz ("T2TK"), the format every maps page
 * since Tiny Toon Adventures reads (take-pack.ts writes it, adapter.js draws it, public.ts and
 * maps-run's take-codec.js pack it):
 *   0 the page level (0 off a map)   1 shown: 1 while the frame is the map at the place below
 *   2-3 x, 4-5 y: where the field's top-left lies on the page level, int16
 *   6 PPUCTRL   7 PPUMASK (at `SNAP_LINE`)   8-9 the nametable x (0-511), 10-11 y (0-479) at line 0,
 *   from `SNAP_LINE`'s scroll   12 the number of CHR bank runs   13 the field's first line
 *   16-87 the runs: 9 bytes each, the first line and the 1 KB CHR bank in each slot $0000-$1FFF
 *   88-91 x, y (int16) on the page's level   96-351 the sprite memory   352-383 the palette
 *   384-4479 the four nametables (mirroring applied)   4480-4510 the scroll by lines: a count and up
 *   to 6 runs (first line, x u16, y at line 0 u16)
 * With game.json `maps.chrRam` (a cart whose tiles live in CHR RAM) the state goes on: 4512-12703
 * the 8 KB of CHR RAM at `SNAP_LINE` (no bank runs: 12 stays 0), so a frame is drawn with no ROM.
 * The take's header gives the state's size: `SIZE_CHR` says the take carries its CHR.
 */
export const SIZE = 4512;
export const CHR = 4512;
export const SIZE_CHR = CHR + 0x2000;
export const BANKS = 16;
export const MAP = 88;
export const OAM = 96;
export const PAL = 352;
export const NT = 384;
export const SCROLL = 4480;
export const RUNS = 6;
/** The visible line whose PPUCTRL/PPUMASK, sprite memory, palette and nametables a frame keeps. */
export const SNAP_LINE = 140;
