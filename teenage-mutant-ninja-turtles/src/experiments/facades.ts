/**
 * The front of the building a door is in, on the overhead map (for the 3D scene: a building's
 * interior stood as that front, src/play/area-3d.html): in the row of 32-px blocks `UP` px over the
 * door, the run of blocks left and right that are not the street's, nor the blocks over them (the street: the map's commonest
 * blocks, together half of all — cobbles and water). Tiles would not do: a front's windows are as
 * common as the cobbles.
 *   node --experimental-strip-types --no-warnings src/experiments/facades.ts
 */
import { overhead, passages, tileAt, type MapDef } from '../level.ts';

export const UP = 12;

/** The blocks that make the street (the commonest, half of the map's blocks). */
export function streetBlocks(m: MapDef): Set<number> {
  const count = new Map<number, number>();
  let all = 0;
  for (let by = 0; by < m.h * 8; by++)
    for (let bx = 0; bx < m.w * 8; bx++) {
      const t = tileAt(m, bx * 4, by * 4);
      if (!t) continue;
      count.set(t.block, (count.get(t.block) ?? 0) + 1);
      all++;
    }
  const out = new Set<number>();
  let sum = 0;
  for (const [block, n] of [...count].sort((a, b) => b[1] - a[1])) {
    if (sum >= all / 2) break;
    out.add(block);
    sum += n;
  }
  return out;
}

/** The front's left and right edges (the map's pixels) around point (x, y) of map `m`. */
export function facade(m: MapDef, x: number, y: number, street = streetBlocks(m)): [number, number] {
  const ty = Math.floor((y - UP) / 32) * 4;
  // Not the street there, nor in the block over it (the roof): a water's edge beside a front is not
  // the street's commonest, but the water lies over it.
  const not = (bx: number) => [ty, ty - 4].every((row) => {
    const t = tileAt(m, bx * 4, row);
    return !!t && !street.has(t.block);
  });
  let a = Math.floor(x / 32), b = a;
  while (not(a - 1)) a--;
  while (not(b + 1)) b++;
  return [a * 32, b * 32 + 32];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (let area = 0; area < 5; area++) {
    const m = overhead(area);
    const street = streetBlocks(m);
    for (const p of passages(m)) {
      const cx = (p.cell % m.w) * 256 + p.x, cy = Math.floor(p.cell / m.w) * 256 + p.y;
      const [l, r] = facade(m, cx, cy, street);
      console.log(`${m.id} → ${p.to}: door ${cx},${cy}  front ${l}-${r} (${r - l} px)`);
    }
  }
}
