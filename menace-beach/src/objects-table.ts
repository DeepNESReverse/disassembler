/**
 * The Objects table for the page and xrom's Objects chapter (STATUS §7): one row per kind, its name
 * and group (kinds.ts), how many the camera sweeps saw made (objects.ts → objects.json) and in which
 * worlds, and its picture (out/levels/kinds-raw: the TAS's when it has one, else the first world's)
 * → out/levels/kinds.json and out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { KINDS } from './kinds.ts';
import { WORLDS } from './maps.ts';
import type { Made } from './objects.ts';

const OUT = 'out/levels';
const made = JSON.parse(readFileSync(join(OUT, 'objects.json'), 'utf8')) as Made[];
const worldOf = new Map(WORLDS.filter((w) => w.name.startsWith('World')).map((w, i) => [w.area, i + 1]));
const raw = readdirSync(join(OUT, 'kinds-raw'));
mkdirSync(join(OUT, 'kinds'), { recursive: true });

/** A PNG's width and height from its header. */
const size = (path: string) => {
  const b = readFileSync(path);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

const kinds = new Set<number>([...Object.keys(KINDS).map(Number), ...made.map((o) => o.kind)]);
const objects = [...kinds]
  .sort((a, b) => a - b)
  .map((kind) => {
    const hex = kind.toString(16).padStart(2, '0');
    const rows = made.filter((o) => o.kind === kind);
    const worlds = [...new Set(rows.map((o) => worldOf.get(o.area)!).filter(Boolean))].sort((a, b) => a - b);
    const source = raw.find((f) => f === `tas-${hex}.png`) ?? raw.filter((f) => f.endsWith(`-${hex}.png`)).sort()[0];
    let img: string | null = null;
    let w = 0;
    let h = 0;
    if (source && existsSync(join(OUT, 'kinds-raw', source))) {
      img = `kinds/${hex}.png`;
      copyFileSync(join(OUT, 'kinds-raw', source), join(OUT, img));
      ({ w, h } = size(join(OUT, img)));
    }
    const k = KINDS[kind] ?? { name: 'unnamed', group: 'other' };
    // The hero is slot 0, which the sweeps leave out (they count slots 1-15): he is in every world.
    if (kind === 0) {
      rows.length = 0;
      worlds.splice(0, worlds.length, ...[...worldOf.values()]);
    }
    return {
      kind,
      id: `$${hex}`,
      name: k.name,
      group: k.group,
      item: k.group === 'gear',
      worth: null,
      count: rows.length,
      sections: worlds,
      note: kind === 0 ? 'slot 0, the hero, in every world' : `kind $${hex} (\`$04D0,X\`); ${rows.length ? `made ${rows.length} times in the camera sweeps` : 'met in the TAS only'}${source ? `, drawn from ${source.startsWith('tas') ? 'the TAS' : `the sweep of area ${Number(source.slice(0, 2))}`}` : ', never drawn'}`,
      img,
      w,
      h,
    };
  });

writeFileSync(
  join(OUT, 'kinds.json'),
  JSON.stringify(
    {
      words: {
        intro:
          'Everything the game makes in its twelve worlds, kind by kind, read from the cartridge and drawn as the game draws it. The game runs its objects as scripts: sixteen slots, each with a kind byte the making script gives; the sprite drawer is called slot by slot, so each picture is the slot’s own sprites. Counted with the camera driven through each world from RAM.',
        place: 'made in the sweeps',
        where: 'world',
        groups: {
          hero: 'The hero.',
          boss: 'The boss.',
          enemy: 'Enemies.',
          gear: 'What lies about and is picked up.',
          hazard: 'Traps.',
          other: 'Everything else: the scripts that run a world, scenery that moves, effects.',
        },
      },
      objects,
    },
    null,
    1
  )
);
console.log(`${objects.length} kinds, ${objects.filter((o) => o.img).length} with a picture, ${made.length} made in all`);
