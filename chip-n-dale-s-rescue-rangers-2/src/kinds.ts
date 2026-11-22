/**
 * The Objects chapter's table: out/levels/kinds-raw.json (src/objects-table.ts) with the names and
 * groups of src/kind-names.ts → out/levels/kinds.json (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/kinds.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { GROUPS, NAMES } from './kind-names.ts';

type Raw = { key: string; kind: number | null; handler: number | null; count: number | null; levels: number[]; img: string; w: number; h: number };
const rows: Raw[] = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8'));
const order = Object.keys(GROUPS);
const hx = (v: number, n = 2) => v.toString(16).toUpperCase().padStart(n, '0');
const objects = rows
  .filter((r) => NAMES[r.key] !== null)
  .map((r) => {
    const [name, group, note] = NAMES[r.key] ?? [`kind ${r.key}`, 'other'];
    return {
      kind: r.kind ?? -1 - (r.handler ?? 0),
      id: r.kind !== null ? '$' + hx(r.kind) : 'handler $' + hx(r.handler ?? 0, 4),
      name,
      group,
      item: group === 'gear',
      worth: null,
      count: r.count,
      sections: r.levels,
      note: note ?? (r.kind !== null ? `handler $${hx(r.handler ?? 0, 4)}` : 'sent by another object'),
      img: r.img,
      w: r.w,
      h: r.h,
    };
  })
  .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (a.sections[0] ?? 99) - (b.sections[0] ?? 99));
const unnamed = rows.filter((r) => NAMES[r.key] === undefined).map((r) => r.key);
writeFileSync(
  'out/levels/kinds.json',
  JSON.stringify(
    {
      words: {
        intro:
          'Everything the stages place, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind byte of the area’s spawn list (PRG bank 3): three bytes an entry, its place and its kind, handed to the spawner when the camera builds that column or row. Things sent by other things have no kind of their own and are named by their handler. Fifteen kinds of the lists are never drawn in the run; the stages are counted as the maps page counts them.',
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
console.log(`out/levels/kinds.json: ${objects.length} kinds${unnamed.length ? `; no name: ${unnamed.join(' ')}` : ''}`);
