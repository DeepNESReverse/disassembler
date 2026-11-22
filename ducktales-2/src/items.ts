/**
 * What the lands' lists place to strike, open or pick up (src/objects.ts; the kinds of the groups
 * `gear` and `sign` (the places never drawn) in src/kind-names.ts) on the maps, with the frame the run uses each up
 * (STATUS §9) → out/levels/items.json.
 *   node --experimental-strip-types --no-warnings src/items.ts
 *
 * Each item lies at its entry's place plus its picture's offset from the slot's place
 * (out/levels/kinds-raw.json, src/objects-table.ts). `hidden`: the page's "never seen" layer — the
 * things of handlers `$14` and `$15` (the drawer skips them, flags bit 4, until Scrooge comes by and
 * they show with a flash: diamonds, medallions, a life) and the places never drawn at all (the way
 * out). The blocks, rocks and ice blocks have bit 4 too, but they are tiles of the map until struck. Over the FCEUX capture, `taken` is the first frame the entry's bit in
 * `$0120` (byte i / 8, bit `$B048 + (i & 7)` of bank 6, `$AF2B-$AF3F`) is set while the land is in
 * play: the spawner never takes that entry again. `n` numbers them in the run's order, per land.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { readCapture } from './capture.ts';
import { spawns } from './objects.ts';
import { NAMES } from './kind-names.ts';
import { banked, inPlay, LEVELS } from './level.ts';

const raw = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')) as { key: string; img: string; w: number; h: number; ox: number; oy: number }[];
const look = new Map(raw.map((r) => [r.key, r]));
const MASK = Array.from({ length: 8 }, (_, i) => banked(6, 0xb048 + i));

interface Item { level: number; entry: number; kind: number; name: string; group: string; hidden: boolean; x: number; y: number; w: number; h: number; img: string; taken: number | null; n: number }
const items: Item[] = [];
for (let l = 0; l < LEVELS; l++) {
  for (const e of spawns(l)) {
    const key = e.kind.toString(16).padStart(2, '0');
    const [name, group] = NAMES[key] ?? [`kind ${key}`, 'other'];
    if (group !== 'gear' && group !== 'sign') continue;
    const never = group === 'sign';
    const lk = look.get(key);
    if (!lk && !never) continue;
    const pic = never ? { img: 'kinds/way.png', w: 16, h: 16, ox: -8, oy: -16 } : lk!;
    items.push({ level: l + 1, entry: e.i, kind: e.kind, name, group, hidden: never || e.handler === 0x14 || e.handler === 0x15, x: e.x + pic.ox, y: e.y + pic.oy, w: pic.w, h: pic.h, img: pic.img, taken: null, n: 0 });
  }
}

for (const c of readCapture()) {
  const r = c.ram;
  if (!inPlay(r)) continue;
  const l = r[0xf6] + 1;
  for (const it of items) {
    if (it.level !== l || it.taken !== null) continue;
    if (r[0x120 + (it.entry >> 3)] & MASK[it.entry & 7]) it.taken = c.frame;
  }
}
for (let l = 1; l <= LEVELS; l++) {
  let n = 0;
  for (const it of items.filter((i) => i.level === l && i.taken !== null).sort((a, b) => a.taken! - b.taken!)) it.n = ++n;
}
writeFileSync('out/levels/items.json', JSON.stringify({ items }, null, 1) + '\n');
const per = new Map<string, { all: number; taken: number; hidden: number }>();
for (const it of items) {
  const v = per.get(it.name) ?? { all: 0, taken: 0, hidden: 0 };
  v.all++;
  if (it.taken !== null) v.taken++;
  if (it.hidden) v.hidden++;
  per.set(it.name, v);
}
console.log(`${items.length} items: ${[...per].map(([k, v]) => `${k} ${v.all} (${v.taken} used by the run${v.hidden ? `, ${v.hidden} hidden` : ''})`).join(', ')}`);
