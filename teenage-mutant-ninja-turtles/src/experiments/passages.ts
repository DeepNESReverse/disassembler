/**
 * Every passage record of every map (level.ts passages): where it is and where it leads.
 *   node --experimental-strip-types --no-warnings src/experiments/passages.ts
 */
import { passages } from '../level.ts';
import { allMaps } from '../render.ts';

const h = (v: number, n = 2) => v.toString(16).padStart(n, '0');
for (const m of allMaps()) {
  const ps = passages(m);
  console.log(`${m.id} (${m.w}×${m.h}, grid ${m.ids.map((i) => h(i)).join(' ')}): ${ps.length}`);
  for (const p of ps) console.log(`   cell ${h(p.cell)} x ${h(p.x)} y ${h(p.y)} -> ${p.to}  hero ${h(p.heroX)},${h(p.heroY)} cam ${h(p.camX, 4)},${h(p.camY, 4)}  @${h(p.at, 5)}`);
}
