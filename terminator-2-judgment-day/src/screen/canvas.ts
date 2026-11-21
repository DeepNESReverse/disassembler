/**
 * The part of a screen that can be repainted without touching its layout: background cells of the chosen
 * palettes whose tile is used by no other cell (so a tile's new pixels show only there), and sprites of the
 * chosen palettes whose tiles no other sprite uses. STATUS §40.
 */
import { attrOf, bgTile, spriteTiles, type Screen } from './screen.ts';

export interface Canvas {
  /** [tx, ty, tile] of the background cells. */
  cells: [number, number, number][];
  /** OAM indexes of the sprites. */
  sprites: number[];
  /** Cells of those palettes left out (their tile is shared). */
  shared: number;
}

/**
 * `sharedOk`: see below.
 * `palettes`: the background palettes (for cells) or sprite palettes (for sprites) to take. `over`: sprites only
 * where every cell under them is blank (tile 0) or of these background palettes — so a sprite of the same palette
 * on another part of the picture (the robot's highlights) is left alone.
 */
type Box = { x0: number; y0: number; x1: number; y1: number };

/** `area`: one box or several (a point in any of them counts). */
export function canvasOf(sc: Screen, palettes: number[], area?: Box | Box[], over?: number[], sharedOk = false): Canvas {
  const nt = sc.nametable;
  // Uses of each tile by its place in CHR ROM (tile numbers can alias: two slots on one bank), background and
  // sprites together.
  const uses = new Map<number, number>();
  const use = (a: number) => uses.set(a, (uses.get(a) ?? 0) + 1);
  for (let i = 0; i < 960; i++) use(bgTile(sc, nt[i]));
  for (let n = 0; n < 64; n++) if (sc.oam[n * 4] < 0xef) for (const a of spriteTiles(sc, sc.oam[n * 4 + 1])) use(a);
  const cells: [number, number, number][] = []; let shared = 0;
  // `sharedOk`: a tile several cells use may be taken when all of them are the picture's (one pattern for all)
  // and no sprite uses it.
  const sharedInside = (t: number) => {
    let n = 0;
    for (let i = 0; i < 960; i++) if (nt[i] === t) { if (!palettes.includes(attrOf(nt, i & 31, i >> 5))) return false; n++; }
    return n === uses.get(bgTile(sc, t));
  };
  const boxes = area === undefined ? undefined : Array.isArray(area) ? area : [area];
  const inArea = (x: number, y: number) => !boxes || boxes.some((b) => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1);
  for (let ty = 0; ty < 30; ty++) for (let tx = 0; tx < 32; tx++) {
    const t = nt[ty * 32 + tx];
    if (!palettes.includes(attrOf(nt, tx, ty)) || !inArea(tx * 8, ty * 8)) continue;
    if (uses.get(bgTile(sc, t)) === 1 || (sharedOk && t !== 0 && sharedInside(t))) cells.push([tx, ty, t]); else if (t !== 0) shared++;
  }
  const tall = (sc.ctrl & 0x20) !== 0;
  const sprites: number[] = [];
  for (let n = 0; n < 64; n++) {
    const y = sc.oam[n * 4], a = sc.oam[n * 4 + 2], x = sc.oam[n * 4 + 3];
    if (y >= 0xef || !palettes.includes(a & 3) || !inArea(x, y + 1)) continue;
    if (over) {
      let ok = true;
      for (const [cx, cy] of [[x, y + 1], [x + 7, y + 1], [x, y + (tall ? 16 : 8)], [x + 7, y + (tall ? 16 : 8)]]) {
        const tx = cx >> 3, ty = cy >> 3;
        if (tx > 31 || ty > 29) continue;
        if (nt[ty * 32 + tx] !== 0 && !over.includes(attrOf(nt, tx, ty))) ok = false;
      }
      if (!ok) continue;
    }
    if (spriteTiles(sc, sc.oam[n * 4 + 1]).every((ad) => uses.get(ad) === 1)) sprites.push(n);
  }
  return { cells, sprites, shared };
}
