/**
 * The things to pick up the areas' spawn lists place (src/objects.ts; the kinds of the group `gear`
 * in src/kind-names.ts — the stars `$1F`) on the maps, with the frame the run takes each (STATUS §9)
 * → out/levels/items.json. The crates are blocks of the map (the block list, STATUS §4), not
 * entries; what a crate gives is not in the lists.
 *   node --experimental-strip-types --no-warnings src/items.ts
 *
 * Each item lies at its entry's place on its page level (less the level's cut) plus its picture's
 * offset from the slot's place (out/levels/kinds-raw.json). Over the FCEUX capture: the slot the
 * entry filled (runs/spawns.json, src/experiments/spawns-check.ts); `taken` the frame that slot let
 * it go (`$02F0,X` low nibble 0) with Chip's middle within 24 px of it. `n` numbers the taken ones in
 * the order the run takes them, per level. `joined`: [stage, x, y] for every stage whose joined map
 * lays the item's part (src/compose.ts); `jn` numbers the taken ones per stage there.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { readCapture } from './capture.ts';
import { spawns } from './objects.ts';
import { NAMES } from './kind-names.ts';
import { AREA_HEADERS, area } from './level.ts';
import { cropOf, pageOf, LEVELS } from './maps.ts';
import { ramCamera } from './camera.ts';
import { joined, joinedPlace } from './compose.ts';

const joins = Array.from({ length: 9 }, (_, i) => joined(i + 1));

const raw = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')) as { key: string; img: string; w: number; h: number; ox: number; oy: number }[];
const look = new Map(raw.map((r) => [r.key, r]));
const GEAR = new Set(
  Object.entries(NAMES)
    .filter(([k, v]) => v && v[1] === 'gear' && !k.startsWith('h'))
    .map(([k]) => parseInt(k, 16)),
);

interface Item { level: number; header: number; entry: number; kind: number; name: string; x: number; y: number; joined: [number, number, number][]; jn: number; w: number; h: number; img: string; frame: number | null; taken: number | null; n: number }
const items: Item[] = [];
const byEntry = new Map<string, Item>();
for (const h of AREA_HEADERS) {
  const a = area(h);
  const n = pageOf(a.grid);
  const crop = cropOf(a.grid);
  for (const e of spawns(h)) {
    if (!GEAR.has(e.kind)) continue;
    const key = e.kind.toString(16).padStart(2, '0');
    const l = look.get(key);
    if (!l) continue;
    const on: [number, number, number][] = [];
    joins.forEach((j, i) => {
      const place = joinedPlace(j, h);
      if (place) on.push([i + 1, ...place(e.x + l.ox, e.y + l.oy)]);
    });
    const it: Item = { level: n, header: h, entry: e.entry, kind: e.kind, name: NAMES[key]![0], x: e.x - crop.ox + l.ox, y: e.y - crop.oy + l.oy, joined: on, jn: 0, w: l.w, h: l.h, img: l.img, frame: null, taken: null, n: 0 };
    items.push(it);
    byEntry.set(`${h}:${e.entry}`, it);
  }
}

const log: { frame: number; header: number; entry: number; kind: number; slot: number }[] = JSON.parse(readFileSync('runs/spawns.json', 'utf8'));
const watch = new Map<number, { slot: number; it: Item }[]>();
for (const s of log) {
  const it = byEntry.get(`${s.header}:${s.entry}`);
  if (!it || s.slot < 0) continue;
  it.frame = s.frame;
  (watch.get(s.frame) ?? watch.set(s.frame, []).get(s.frame)!).push({ slot: s.slot, it });
}
const live: { slot: number; it: Item }[] = [];
for (const c of readCapture()) {
  const r = c.ram;
  for (const w of watch.get(c.frame) ?? []) live.push(w);
  for (let i = live.length - 1; i >= 0; i--) {
    const { slot, it } = live[i];
    if (r[0x2f0 + slot] & 0x0f) continue;
    const cam = ramCamera(r);
    const crop = cropOf(LEVELS[it.level - 1].grid);
    const hx = cam.x + (((r[0x320] << 8) | r[0x314]) << 16 >> 16) - crop.ox;
    const hy = cam.y + (((r[0x308] << 8) | r[0x2fc]) << 16 >> 16) - crop.oy;
    const near = Math.abs(it.x + it.w / 2 - hx) < 24 && Math.abs(it.y + it.h / 2 - (hy - 8)) < 24;
    if (near) it.taken = c.frame;
    live.splice(i, 1);
  }
}
for (let l = 1; l <= LEVELS.length; l++) {
  let n = 0;
  for (const it of items.filter((i) => i.level === l && i.taken !== null).sort((a, b) => a.taken! - b.taken!)) it.n = ++n;
}
for (let st = 1; st <= 9; st++) {
  let n = 0;
  for (const it of items.filter((i) => i.taken !== null && i.joined.some(([s]) => s === st)).sort((a, b) => a.taken! - b.taken!)) it.jn = ++n;
}
writeFileSync('out/levels/items.json', JSON.stringify({ items }, null, 1) + '\n');
console.log(`${items.length} items: ${items.map((it) => `${it.name} level ${it.level} at ${it.x},${it.y}${it.taken ? ` taken ${it.taken}` : it.frame ? ` met ${it.frame}` : ''}`).join('; ')}`);
