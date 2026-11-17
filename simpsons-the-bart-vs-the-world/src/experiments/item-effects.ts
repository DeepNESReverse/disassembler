/**
 * What taking an item does: for every take of out/levels/items.json, the cells of $0400-$07FF that
 * differ between the frame before and 3 frames after, with their values; per look (the number, the
 * same in every world), the cells every take of it changes.
 *   node --experimental-strip-types --no-warnings src/experiments/item-effects.ts
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';

type It = { map: number; look: number; taken: number | null; key: string };
const { items } = JSON.parse(readFileSync('out/levels/items.json', 'utf8')) as { items: It[] };
const takes = items.filter((i) => i.taken !== null).sort((p, q) => p.taken! - q.taken!);
const run = new Run();
const h = (v: number, w = 2) => v.toString(16).padStart(w, '0');
const byLook = new Map<number, Map<string, number>>();
const count = new Map<number, number>();
const SKIP = new Set([0x6d0, 0x6d1, 0x6ce, 0x6cf]);
for (const t of takes) {
  run.to(t.taken! - 1);
  const a = run.m.ram.slice();
  run.to(t.taken! + 3);
  const b = run.m.ram;
  const diff: string[] = [];
  for (let c = 0x400; c < 0x800; c++) if (a[c] !== b[c] && !SKIP.has(c) && !(c >= 0x600 && c < 0x680) && !(c >= 0x500 && c < 0x5c0)) diff.push(h(c, 3));
  const show = ['6b3', '6b4', '6be', '6bf'].map((c) => `${c}:${h(a[parseInt(c, 16)])}>${h(b[parseInt(c, 16)])}`).join(' ');
  console.log(`f${t.taken} map ${h(t.map)} look ${h(t.look)} (${t.key}): ${show} | ${diff.join(' ')}`);
  if (!byLook.has(t.look)) byLook.set(t.look, new Map());
  count.set(t.look, (count.get(t.look) ?? 0) + 1);
  for (const c of diff) byLook.get(t.look)!.set(c, (byLook.get(t.look)!.get(c) ?? 0) + 1);
}
for (const [look, cells] of [...byLook].sort((p, q) => p[0] - q[0])) {
  const n = count.get(look)!;
  console.log(`look ${h(look)}: ${n} takes; in every one: ${[...cells].filter(([, k]) => k === n).map(([c]) => c).join(' ')}`);
}
