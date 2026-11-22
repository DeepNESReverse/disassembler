/**
 * out/levels/kinds.json (xrom's Objects chapter) from out/levels/kinds-raw.json (src/objects-table.ts)
 * and the names (src/kind-names.ts), without replaying the run. Only the named rows are kept: the list
 * kinds, Darkwing, and the pictures of the things left by enemies, the gas and the points; the other
 * pictures no list places (the enemies' and bosses' other frames, their shots) stay in kinds-raw.json.
 *   node --experimental-strip-types --no-warnings src/kinds.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { GROUPS, NAMES } from './kind-names.ts';

const rows = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')) as { key: string; kind: number | null; picture: number | null; count: number | null; levels: number[]; img: string; w: number; h: number }[];
/** The page levels a picture key was seen on, over every stage's variant (`a14-0` … `a14-6`). */
const seenOn = (key: string) => {
  if (!key.startsWith('a')) return rows.find((r) => r.key === key)?.levels ?? [];
  const pic = key.slice(0, 3);
  return [...new Set(rows.filter((r) => r.key.startsWith(pic + '-')).flatMap((r) => r.levels))].sort((a, b) => a - b);
};
const hx = (v: number) => v.toString(16).toUpperCase().padStart(2, '0');
const objects = rows
  .filter((r) => NAMES[r.key])
  .map((r) => {
    const [name, group, note] = NAMES[r.key];
    const pic = r.picture !== null ? `picture $${hx(r.picture)}` : '';
    return {
      kind: r.kind ?? (r.key === 'hero' ? -1 : -2 - (r.picture ?? 0)),
      id: r.kind !== null ? '$' + r.key.toUpperCase() : r.key === 'hero' ? 'hero' : 'picture $' + r.key.slice(1, 3).toUpperCase(),
      name,
      group,
      item: group === 'item',
      worth: null,
      count: r.count,
      sections: seenOn(r.key),
      note: [note, r.kind !== null ? pic : 'no list places it'].filter(Boolean).join('; '),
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
          'Everything the stages place, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind byte of the stage’s list (five arrays of PRG bank 4, in the order of x): an entry takes a free slot when the camera comes near, its picture, flags and strength from the kind’s four bytes. The things enemies leave, Darkwing’s gas and the points shown have no kind: they are named by their picture. The stages are counted in the run’s order: 1 the Sewers, 2 the Bridge, 3 the City, 4 the Woods, 5 the Harbour, 6 the Tower, 7 the Ship and F.O.W.L.’s hall.',
        place: 'in the lists',
        where: 'stage',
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
const missing = Object.keys(NAMES).filter((k) => !rows.some((r) => r.key === k));
if (missing.length) console.log(`named but not drawn: ${missing.join(' ')}`);
