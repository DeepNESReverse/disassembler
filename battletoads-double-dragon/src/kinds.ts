/**
 * The Objects chapter's table from src/objects-table.ts' looks (out/levels/looks-raw.json) and the
 * spawn counts (src/objects.ts' check of the run): out/levels/kinds.json.
 *   node --experimental-strip-types --no-warnings src/kinds.ts
 *
 * One row a kind; a kind whose picture is another thing on another level ($01 is a ship on level 4,
 * $3C a blue fighter on level 5 and the Dark Queen on level 7, …) gets a row a level. Names are read
 * off the pictures (the bosses' names from the game's own box and manual are not used): not checked
 * by the user yet.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS } from './level.ts';

type Group = 'hero' | 'boss' | 'enemy' | 'shot' | 'hazard' | 'gear' | 'other';
/** id or id:level → [name, group]. */
const NAMES: Record<string, [string, Group]> = {
  '00': ['a hit’s flash', 'other'],
  '01': ['player 1: a Battletoad', 'hero'],
  '01:4': ['player 1’s space ship', 'hero'],
  '02': ['player 2: a Double Dragon brother', 'hero'],
  '09': ['a soldier in blue armour', 'enemy'],
  '09:7': ['a soldier in green', 'enemy'],
  '0b': ['a walker’s arm (red and blue)', 'enemy'],
  '0c': ['a walker’s arm (blue)', 'enemy'],
  '0f': ['a walker’s body', 'enemy'],
  '10': ['the drop pod the players come in', 'other'],
  '12': ['a blue ball', 'hazard'],
  '16': ['a golden ring', 'hazard'],
  '18': ['a spark running down the shaft', 'hazard'],
  '19': ['a coil (gold)', 'hazard'],
  '1a': ['a red pin', 'hazard'],
  '1b': ['a golden saw blade', 'hazard'],
  '1c': ['a red raven', 'enemy'],
  '1d': ['a golden fist cannon', 'hazard'],
  '1e': ['a blue gun turret', 'enemy'],
  '1f': ['a blue gun on the wall', 'enemy'],
  '21': ['a coil (gold, another)', 'hazard'],
  '23': ['a red raven (another)', 'enemy'],
  '24': ['an asteroid', 'hazard'],
  '25': ['four sparks flying apart', 'other'],
  '26': ['a red shot', 'shot'],
  '27': ['a spiked mine', 'hazard'],
  '28': ['a red saucer', 'enemy'],
  '2a': ['an electric arc', 'hazard'],
  '2b': ['a pellet', 'shot'],
  '2c': ['a golden claw', 'hazard'],
  '2d': ['a golden clamp', 'hazard'],
  '2e': ['a pipe (a weapon to pick up)', 'gear'],
  '2f': ['a hit’s star', 'other'],
  '30': ['a golden egg', 'gear'],
  '31': ['a thug in green trousers', 'enemy'],
  '32': ['a big golden spearhead', 'hazard'],
  '33': ['a giant in blue armour', 'boss'],
  '34': ['a hanging chain', 'hazard'],
  '35': ['a bullet', 'shot'],
  '37': ['a blast', 'other'],
  '38': ['a golden shell', 'shot'],
  '39': ['a green cannon', 'enemy'],
  '3a': ['a blue speeder bike', 'gear'],
  '3b': ['the corridors’ boss: a big rat in goggles', 'boss'],
  '3c': ['a fighter in blue', 'enemy'],
  '3c:7': ['the Dark Queen', 'boss'],
  '3d': ['a brute (brown)', 'enemy'],
  '3d:3': ['a gunner with a bazooka', 'enemy'],
  '3d:5': ['a brute (blue)', 'enemy'],
  '3e': ['a small blue shot', 'shot'],
  '3f': ['a leaping fighter', 'enemy'],
  '40': ['a thug (orange)', 'enemy'],
  '41': ['a thug with a pigtail', 'enemy'],
  '42': ['a thug (orange, another)', 'enemy'],
  '43': ['a thug in a mohawk', 'enemy'],
  '44': ['a coil (blue)', 'hazard'],
  '47': ['a missile', 'hazard'],
  '48': ['a golden pillar', 'hazard'],
  '49': ['a spark (another)', 'hazard'],
  '4a': ['a soldier with a gun', 'enemy'],
  '4b': ['a laser beam', 'hazard'],
  '4c': ['a bolt of lightning', 'hazard'],
  '4e': ['a blue gun', 'enemy'],
  '4f': ['the hull’s boss: a big bald brute', 'boss'],
  '50': ['a blue block', 'other'],
  '50:2': ['a golden egg (another)', 'gear'],
  '50:3': ['a blue ball (another)', 'hazard'],
  '50:5': ['a golden egg (another)', 'gear'],
  '50:6': ['a blue disc', 'hazard'],
  '51': ['a golden plank', 'hazard'],
  '52': ['a flying kicker', 'enemy'],
  '53': ['a green alien column', 'enemy'],
  '54': ['a blue barrel', 'hazard'],
  '55': ['a biker on a speeder', 'enemy'],
  '57': ['a woman with a whip', 'enemy'],
  '58': ['the arrow: go on', 'other'],
  '59': ['the level card', 'other'],
  '5b': ['a small hand', 'other'],
};

const raw = JSON.parse(readFileSync('out/levels/looks-raw.json', 'utf8'));
const counts: Record<string, number> = JSON.parse(readFileSync('out/levels/spawn-counts.json', 'utf8'));
const h2 = (v: number) => v.toString(16).padStart(2, '0');
const looks = Object.entries(raw.looks as Record<string, { level: number; img: string; w: number; h: number }>).map(([k, v]) => ({ kind: Number(k.split(':')[0]), ...v }));
const objects = [];
for (const s of raw.seen as { kind: number; levels: number[] }[]) {
  const id = h2(s.kind);
  const levels = [...s.levels].sort((a, b) => a - b);
  // Rows: one a level that has a name of its own, one for the rest.
  const own = levels.filter((l) => NAMES[`${id}:${l}`]);
  const rest = levels.filter((l) => !NAMES[`${id}:${l}`]);
  for (const part of [...own.map((l) => [l]), rest]) {
    if (!part.length) continue;
    const look = looks.find((x) => x.kind === s.kind && part.includes(x.level));
    if (!look) continue;
    const [name, group] = NAMES[part.length === 1 && own.includes(part[0]) ? `${id}:${part[0]}` : id] ?? [`kind $${id.toUpperCase()}`, 'other'];
    const n = counts[id];
    objects.push({
      kind: s.kind,
      id: `$${id.toUpperCase()}`,
      name,
      group,
      item: group === 'gear',
      worth: null,
      count: n ?? null,
      sections: part,
      note: `${n ? `${n} placed by the levels’ lists in the run` : 'made by the game’s code, not in the lists'}; levels ${part.join(', ')}`,
      img: look.img,
      w: look.w,
      h: look.h,
    });
  }
}
const order: Group[] = ['hero', 'boss', 'enemy', 'shot', 'hazard', 'gear', 'other'];
objects.sort((a, b) => order.indexOf(a.group as Group) - order.indexOf(b.group as Group) || a.kind - b.kind);
const words = {
  intro:
    'Everything the game puts on the field, kind by kind, read from the cartridge and drawn as the game draws it in Lobsterzelda and feos’s run. The id is the kind in the object’s slot ($03C2 in the RAM); each area’s list in the cartridge places the enemies, the bosses and the things in the way, and the game’s own code makes the shots, the sparks and the flashes.',
  place: 'in the lists',
  where: 'level',
  groups: {
    hero: 'The two players: a Battletoad and a Double Dragon brother in the run.',
    boss: 'The bosses.',
    enemy: 'The enemies.',
    shot: 'Fired or thrown at the players.',
    hazard: 'Things in the way.',
    gear: 'What the players pick up or ride.',
    other: 'The rest: flashes, cards, the drop pod.',
  },
  levels: LEVELS.map((l) => ({ n: l.level, label: `Level ${l.level} — ${l.name.toLowerCase()}` })),
};
writeFileSync('out/levels/kinds.json', JSON.stringify({ words, objects }) + '\n');
console.log(`${objects.length} rows`);
