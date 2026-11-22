/**
 * What the levels place to open or pick up, and what a player never sees, on the maps (STATUS §9) →
 * out/levels/items.json.
 *   node --experimental-strip-types --no-warnings src/items.ts
 *
 * - From the lists (src/objects.ts): the kinds of the group `gear` (chests, big chests) on the
 *   "items" layer; on the "never seen" layer (`hidden`) the hidden treasures (`$32-$39`, `$3B`: never
 *   drawn until the cane or the pogo strikes them, src/kind-names.ts) and the big chests that hold the
 *   map pieces (`$6E`, `$6F`). Each lies at its entry's place plus its picture's offset from the slot's
 *   place (out/levels/kinds-raw.json); a never-drawn one as the picture of what it becomes. The map's
 *   y is the world's less 16 px per room row (STATUS §6).
 * - `taken`: over the FCEUX capture, the first frame the entry's flag (`$030E + 40 row + i`, src/objects.ts)
 *   is 0 while the level is in play: the spawner never brings it back. `n` numbers them in the run's
 *   order, per level.
 * - From the maps: every block `$EC-$F7` (the breakable ones: `$F540-$F575` turns block b into b − `$EB`
 *   when the cane or the pogo strikes it; `$F4-$F7` only with the cane's upgrade, a bit of `$D1`) on the
 *   "never seen" layer as a box, `kind: -1`, `block` its number — but those on a room's top block
 *   row, the ceiling, which the run never strikes (counted apart).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { readCapture } from './capture.ts';
import { spawns } from './objects.ts';
import { NAMES } from './kind-names.ts';
import { inPlay, level, mapTile, COLS, ROWS, LEVELS } from './level.ts';

const raw = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')) as { key: string; img: string; w: number; h: number; ox: number; oy: number }[];
const look = new Map(raw.map((r) => [r.key, r]));
const BECOMES: Record<number, number> = { 0x32: 0x2a, 0x33: 0x2b, 0x34: 0x2c, 0x35: 0x2d, 0x36: 0x67, 0x37: 0x68, 0x38: 0x69, 0x39: 0x66, 0x3b: 0x52 };
const MAP_CHESTS = new Set([0x6e, 0x6f]);
const hx2 = (v: number) => v.toString(16).padStart(2, '0');

interface Item { level: number; row: number; entry: number; kind: number; block?: number; name: string; group: string; hidden: boolean; x: number; y: number; w: number; h: number; img: string; taken: number | null; n: number; note?: string }
const items: Item[] = [];
const onMap = (wy: number) => wy - 16 * Math.floor(wy / 256);
for (let l = 0; l < LEVELS; l++) {
  for (const e of spawns(l)) {
    const key = hx2(e.kind);
    const [name, group] = NAMES[key] ?? [`kind ${key}`, 'other'];
    const hiddenThing = BECOMES[e.kind] !== undefined;
    if (group !== 'gear' && !hiddenThing) continue;
    const lk = look.get(hiddenThing ? hx2(BECOMES[e.kind]) : key);
    if (!lk) continue;
    items.push({
      level: l + 1, row: e.row, entry: e.i, kind: e.kind, name, group,
      hidden: hiddenThing || MAP_CHESTS.has(e.kind),
      x: e.x + lk.ox, y: onMap(e.y) + lk.oy, w: lk.w, h: lk.h, img: lk.img, taken: null, n: 0,
      ...(hiddenThing ? { note: `becomes ${NAMES[hx2(BECOMES[e.kind])]?.[0] ?? hx2(BECOMES[e.kind])}` } : {}),
    });
  }
}

for (const c of readCapture()) {
  const r = c.ram;
  if (!inPlay(r)) continue;
  const l = r[0xc8] + 1;
  for (const it of items) {
    if (it.level !== l || it.taken !== null) continue;
    if (r[0x30e + 40 * it.row + it.entry] === 0) it.taken = c.frame;
  }
}
for (let l = 1; l <= LEVELS; l++) {
  let n = 0;
  for (const it of items.filter((i) => i.level === l && i.taken !== null).sort((a, b) => a.taken! - b.taken!)) it.n = ++n;
}

// The breakable blocks, from the maps.
const blocks: Item[] = [];
const ceiling: number[] = [];
for (let l = 0; l < LEVELS; l++) {
  const lv = level(l);
  for (let ty = 0; ty < ROWS * 30; ty += 2)
    for (let tx = 0; tx < COLS * 32; tx += 2) {
      const t = mapTile(lv, tx, ty);
      if (!t || !t.room || t.block < 0xec || t.block > 0xf7) continue;
      // A room's top block row (its ceiling under the room above) holds the same blocks in long rows
      // (Niagara's 318 `$EC`, Mu's 302 `$F4`): the run never strikes one; counted apart, not shown.
      if (ty % 30 === 0) {
        ceiling[l] = (ceiling[l] ?? 0) + 1;
        continue;
      }
      blocks.push({
        level: l + 1, row: Math.floor(ty / 30), entry: -1, kind: -1, block: t.block,
        name: t.block >= 0xf4 ? 'A block the upgraded cane breaks' : 'A breakable block',
        group: 'block', hidden: true, x: tx * 8, y: ty * 8, w: 16, h: 16, img: '', taken: null, n: 0,
      });
    }
}
writeFileSync('out/levels/items.json', JSON.stringify({ items: [...items, ...blocks] }, null, 1) + '\n');
const per = new Map<string, { all: number; taken: number; hidden: number }>();
for (const it of [...items, ...blocks]) {
  const k = `${it.name}${it.level ? '' : ''}`;
  const v = per.get(k) ?? { all: 0, taken: 0, hidden: 0 };
  v.all++;
  if (it.taken !== null) v.taken++;
  if (it.hidden) v.hidden++;
  per.set(k, v);
}
console.log(`${items.length} things and ${blocks.length} breakable blocks:`);
for (const [k, v] of per) console.log(`  ${k}: ${v.all}${v.taken ? `, ${v.taken} used by the run` : ''}${v.hidden ? `, ${v.hidden} never seen` : ''}`);
for (let l = 1; l <= LEVELS; l++) console.log(`  level ${l}: ${blocks.filter((b) => b.level === l).length} breakable blocks (${ceiling[l - 1] ?? 0} more on the rooms' top rows), ${items.filter((i) => i.level === l && i.hidden).length} hidden things`);
