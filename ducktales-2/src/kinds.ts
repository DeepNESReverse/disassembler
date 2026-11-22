/**
 * out/levels/kinds.json again from out/levels/kinds-raw.json (src/objects-table.ts) and the names
 * (src/kind-names.ts), without replaying the run: for a change of names alone.
 *   node --experimental-strip-types --no-warnings src/kinds.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { GROUPS, NAMES } from './kind-names.ts';

// The way-out places are never drawn (their picture 0 would be Scrooge's): a dashed square stands
// for them, kinds/way.png.
const WAY = new Array(16 * 16).fill(-1);
for (let i = 0; i < 16; i++)
  if ((i >> 1) % 2 === 0) for (const [x, y] of [[i, 0], [i, 15], [0, i], [15, i]]) WAY[y * 16 + x] = 0xffcf3a;
writeFileSync('out/levels/kinds/way.png', encodePng(WAY, 16, 16, 1));

const rows = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')) as { key: string; kind: number | null; handler: number | null; count: number | null; levels: number[]; img: string; w: number; h: number }[];
const hx = (v: number) => v.toString(16).toUpperCase().padStart(2, '0');
const objects = rows.map((r) => {
  const [name, group, note] = NAMES[r.key] ?? [`kind ${r.key}`, 'other'];
  const never = group === 'sign';
  return {
    kind: r.kind ?? (r.key === 'hero' ? -1 : -2 - (r.handler ?? 0)),
    id: r.kind !== null ? '$' + r.key.toUpperCase() : r.key === 'hero' ? 'hero' : 'handler $' + r.key.slice(1).toUpperCase(),
    name,
    group,
    item: group === 'gear',
    worth: null,
    count: r.count,
    sections: r.levels,
    note: note ?? (r.kind !== null ? `handler $${hx(r.handler ?? 0)}` : 'sent by another object'),
    ...(never ? { img: 'kinds/way.png', w: 16, h: 16 } : { img: r.img, w: r.w, h: r.h }),
  };
});
writeFileSync(
  'out/levels/kinds.json',
  JSON.stringify(
    {
      words: {
        intro:
          'Everything the lands place, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind byte of the land’s list (PRG bank 6): each entry puts one in a free slot when the camera comes near, with its picture, handler and flags from the kind’s record. Things sent by other things have no kind of their own and are named by their handler. The lands are counted in the game’s order: 1 the Amazon, 2 Transylvania, 3 the African Mines, 4 the Himalayas, 5 the Moon.',
        place: 'in the lists',
        where: 'land',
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
