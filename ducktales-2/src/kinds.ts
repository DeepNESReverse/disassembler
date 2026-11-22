/**
 * out/levels/kinds.json from out/levels/kinds-raw.json (src/objects-table.ts) and the names
 * (src/kind-names.ts), without replaying the run: for a change of names alone. The kinds the lists
 * place that are never drawn (the senders, the hidden treasures the run leaves) get a dashed square,
 * kinds/never.png.
 *   node --experimental-strip-types --no-warnings src/kinds.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { GROUPS, NAMES } from './kind-names.ts';
import { handlerOf, spawns } from './objects.ts';
import { LEVELS } from './level.ts';

const NEVER = new Array(16 * 16).fill(-1);
for (let i = 0; i < 16; i++)
  if ((i >> 1) % 2 === 0) for (const [x, y] of [[i, 0], [i, 15], [0, i], [15, i]]) NEVER[y * 16 + x] = 0xd070ff;
writeFileSync('out/levels/kinds/never.png', encodePng(NEVER, 16, 16, 1));

type Raw = { key: string; kind: number | null; handler: number | null; count: number | null; levels: number[]; img: string; w: number; h: number };
const rows = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')) as Raw[];
const placed = new Map<number, { n: number; levels: Set<number> }>();
for (let l = 0; l < LEVELS; l++)
  for (const e of spawns(l).filter((e) => e.kind < 0x99)) {
    const w = placed.get(e.kind) ?? { n: 0, levels: new Set<number>() };
    w.n++;
    w.levels.add(l + 1);
    placed.set(e.kind, w);
  }
const drawn = new Set(rows.map((r) => r.key));
for (const [kind, p] of placed) {
  const key = kind.toString(16).padStart(2, '0');
  if (drawn.has(key)) continue;
  rows.push({ key, kind, handler: handlerOf(kind), count: p.n, levels: [...p.levels].sort(), img: 'kinds/never.png', w: 16, h: 16 });
}
rows.sort((a, b) => (a.kind ?? -1) - (b.kind ?? -1));

const hx = (v: number) => v.toString(16).toUpperCase().padStart(4, '0');
const objects = rows.map((r) => {
  const [name, group, note] = NAMES[r.key] ?? [`kind ${r.key}`, 'other'];
  return {
    kind: r.kind ?? -1,
    id: r.kind !== null ? '$' + r.key.toUpperCase() : 'hero',
    name,
    group,
    item: group === 'gear',
    worth: null,
    count: r.count,
    sections: r.levels,
    note: [note, r.handler !== null ? `handler $${hx(r.handler)}` : null, r.count === null && r.kind !== null ? 'sent by another object' : null].filter(Boolean).join('; '),
    img: r.img,
    w: r.w,
    h: r.h,
  };
});
writeFileSync(
  'out/levels/kinds.json',
  JSON.stringify(
    {
      words: {
        intro:
          'Everything the levels place, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind byte (a slot’s $03FE): the levels’ lists (PRG bank 6) put one in a free slot when the camera comes near, and things sent by other things (a chest’s diamond, a boss’s fireball) take a slot with a kind of their own. The levels are counted in the game’s order: 1 Niagara, 2 Bermuda, 3 Egypt, 4 Mu, 5 Scotland, 6 the secret underground of Scotland, 7 the ship of the last level.',
        place: 'in the lists',
        where: 'level',
        groups: GROUPS,
      },
      objects,
    },
    null,
    1,
  ) + '\n',
);
const by = new Map<string, number>();
for (const o of objects) by.set(o.group, (by.get(o.group) ?? 0) + 1);
console.log(`out/levels/kinds.json: ${objects.length} kinds (${[...by].map(([g, n]) => `${g} ${n}`).join(', ')})`);
