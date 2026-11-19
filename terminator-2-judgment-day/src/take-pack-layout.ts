/** Where things lie in a frame's state of out/levels/take.bin.gz (src/take-pack.ts has the layout). */
export const SIZE = 4480;
export const BANKS = 16;
/** The field's top-left on the page's map, int16 x then y. */
export const MAP = 88;
export const OAM = 96;
export const PAL = 352;
export const NT = 384;
/** The field: lines 0-219, one scroll; the status bar below has its own. */
export const FIELD = 220;

/**
 * The layout as the maps page's take packer has it (src/maps-run/take-codec.js): the sprites, the
 * palette, the nametables, the field's height, and the bytes the area's world is found from (the
 * area, the field's place on its map, the plane's scroll).
 */
export const PACK_LAYOUT = {
  oam: OAM,
  pal: PAL,
  nt: NT,
  field: FIELD,
  world: { area: 0, mapX: 2, mapY: 4, scrollX: 8, scrollY: 10 },
};
