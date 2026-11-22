/**
 * The map's block under every entry of the zones' lists, by kind (STATUS §9): the kinds $0B-$0F
 * all lie on blocks of kind $F (the crates).
 *   node --experimental-strip-types --no-warnings src/experiments/under-entries.ts
 */
import { spawns } from '../objects.ts';
import { tileAt, zone, ZONES } from '../level.ts';
const by = new Map<string, Map<string, number>>();
for (let z = 0; z < ZONES; z++) {
  const zn = zone(z);
  for (const s of spawns(z)) {
    const t = tileAt(zn, s.x >> 3, s.y >> 3);
    const k = `kind ${s.kind.toString(16)} h ${s.handler.toString(16)} p ${s.picture.toString(16)}`;
    if (!by.has(k)) by.set(k, new Map());
    const v = t ? `set${zn.set}:b${t.block.toString(16)}/k${t.kind.toString(16)}` : 'none';
    by.get(k)!.set(v, (by.get(k)!.get(v) ?? 0) + 1);
  }
}
for (const [k, v] of [...by].sort()) console.log(k, [...v].map(([a, n]) => `${a}×${n}`).join(' '));
