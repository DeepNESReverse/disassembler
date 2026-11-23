/**
 * Where the run's background colours differ from the area header's (STATUS §6): per piece, the 32-px
 * columns (rows) whose 16 colours the game showed are not the header's, and those colours.
 *
 *   node --experimental-strip-types src/experiments/palette-columns.ts
 */
import { readFileSync } from 'node:fs';
import { distinctPieces } from '../render.ts';

const cols: Record<string, (number[] | null)[]> = JSON.parse(readFileSync('out/levels/chr-columns.json', 'utf8'));
const hex = (p: number[]) => p.map((v) => v.toString(16).padStart(2, '0')).join('');
for (const { piece: p } of distinctPieces()) {
  const c = cols[p.id];
  if (!c) continue;
  const own = hex(p.h.palette.slice(0, 16));
  const odd = new Map<string, number[]>();
  c.forEach((v, k) => {
    if (!v || v.length < 18) return;
    const h = hex(v.slice(2));
    if (h !== own) odd.set(h, [...(odd.get(h) ?? []), k]);
  });
  if (!odd.size) continue;
  console.log(`${p.id}: header ${own}`);
  for (const [h, ks] of odd) console.log(`   ${h}  columns ${ks.join(' ')}`);
}
