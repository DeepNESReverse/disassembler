/**
 * The objects table's names and groups (STATUS §8): out/levels/kinds-raw.json (src/objects-table.ts)
 * → out/levels/kinds.json for xrom's Objects chapter. A name says what the picture shows, where the
 * game itself does not name it; the bosses are told by their spawn bytes (`$B0`, `$B9`, `$C2`, `$CB`,
 * `$D4`, `$DD`: areas 1, 1, 3, 4, 5, 6) and the cartoon's names given where the picture is plainly
 * the character. The pick-ups' icons are the game's own boxes.
 *   node --experimental-strip-types --no-warnings src/kind-names.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';

type Group = 'hero' | 'boss' | 'enemy' | 'shot' | 'hazard' | 'item' | 'effect' | 'other';
const N: Record<string, [Group, string]> = {
  hero: ['hero', 'the turtle (slot 0)'],
  '00': ['other', 'slot 1: the turtle’s blow and thrown weapon; April, held in area 1’s last room, is drawn from it too'],
  '01': ['effect', 'a ring of sparks: something vanishing'],
  '02': ['item', 'pizza: a slice'],
  '03': ['item', 'pizza: half'],
  '05': ['effect', 'a ring of sparks'],
  '06': ['item', 'shurikens'],
  '09': ['hazard', 'a bomb in the dam (one of eight to defuse)'],
  '0C': ['item', 'missiles'],
  '0D': ['item', 'a pick-up with a running figure'],
  '10': ['enemy', 'a roller on the overhead map'],
  '11': ['boss', 'Rocksteady (with Bebop)'],
  '12': ['item', 'missiles for the Party Wagon (overhead map)'],
  '15': ['enemy', 'a Foot soldier'],
  '19': ['shot', 'a bullet'],
  '1A': ['shot', 'a thrown shuriken'],
  '1B': ['hazard', 'a wheel in the dam'],
  '1C': ['hazard', 'a ring in the dam'],
  '1D': ['hazard', 'a ring in the dam'],
  '1E': ['hazard', 'a ring in the dam'],
  '1F': ['hazard', 'electric seaweed'],
  '20': ['hazard', 'electric seaweed'],
  '21': ['hazard', 'electric seaweed'],
  '22': ['hazard', 'electric seaweed'],
  '23': ['hazard', 'electric seaweed'],
  '24': ['hazard', 'electric seaweed'],
  '25': ['hazard', 'electric seaweed'],
  '26': ['hazard', 'electric seaweed'],
  '29': ['shot', 'a bullet'],
  '2A': ['shot', 'a missile'],
  '2B': ['enemy', 'a pair of flying bugs'],
  '2C': ['effect', 'an explosion'],
  '2F': ['shot', 'a blue arc'],
  '30': ['enemy', 'a Foot soldier with a purple head'],
  '31': ['shot', 'a streak of fire'],
  '32': ['effect', 'a ring of sparks'],
  '35': ['enemy', 'a small yellow creature'],
  '36': ['effect', 'a ring of sparks'],
  '37': ['effect', 'a ring of sparks'],
  '38': ['effect', 'a ring of sparks'],
  '39': ['shot', 'a spinning cross'],
  '3A': ['effect', 'a ring of sparks'],
  '3B': ['shot', 'a spinning cross'],
  '3C': ['effect', 'a ring of sparks'],
  '3D': ['shot', 'a spinning cross'],
  '3E': ['shot', 'a beam'],
  '40': ['enemy', 'a crouching purple creature'],
  '41': ['hazard', 'a spiked bar'],
  '42': ['enemy', 'a jet'],
  '43': ['shot', 'a bomb dropped by the jet'],
  '44': ['shot', 'a laser'],
  '48': ['hazard', 'a spiked bar'],
  '49': ['enemy', 'a crouching pink mutant'],
  '4A': ['shot', 'a purple crescent'],
  '4B': ['enemy', 'a man of fire'],
  '4C': ['shot', 'a ball of fire'],
  '4D': ['shot', 'a bullet'],
  '4E': ['shot', 'a bullet'],
  '52': ['effect', 'an explosion'],
  '70': ['boss', 'Bebop (area 1)'],
  '71': ['boss', 'Rocksteady (area 1)'],
  '72': ['boss', 'area 3’s boss'],
  '73': ['enemy', 'a green mutant'],
  '74': ['boss', 'area 4’s boss: a part of the robot (the rest is background)'],
  '75': ['boss', 'the Technodrome’s eye (area 5)'],
  '76': ['boss', 'the Technodrome’s turret (area 5)'],
  '77': ['hazard', 'the Technodrome’s lightning'],
  '78': ['enemy', 'a red claw'],
  '79': ['boss', 'Shredder (area 6)'],
  '80': ['shot', 'a ball'],
  '81': ['enemy', 'a flying insect'],
  '82': ['enemy', 'a jellyfish'],
  '83': ['enemy', 'a blue crawler'],
  '84': ['enemy', 'an eye on legs'],
  '85': ['enemy', 'a blue flyer'],
  '86': ['enemy', 'a purple moth'],
  '88': ['enemy', 'a turret'],
  '89': ['shot', 'a beam'],
  '8D': ['enemy', 'a red and blue walker'],
  '8F': ['enemy', 'a flying gunner'],
  '91': ['enemy', 'a man with a chainsaw'],
  '92': ['enemy', 'a green runner'],
  '93': ['shot', 'a boomerang'],
  '94': ['enemy', 'a green plant-like mutant'],
  '95': ['shot', 'a short bar'],
  '96': ['enemy', 'a red winged bug'],
  '97': ['enemy', 'a purple soldier'],
  '98': ['enemy', 'a leaping purple mutant'],
  '99': ['shot', 'a small shuriken'],
  '9A': ['enemy', 'a roller car'],
  '9B': ['enemy', 'a roller car'],
  '9C': ['enemy', 'a roller car'],
  A0: ['enemy', 'a pink tentacle'],
  A1: ['shot', 'a small shot'],
  A2: ['hazard', 'a wall of bricks'],
  A3: ['enemy', 'a red ball on legs'],
  A4: ['other', 'a shield'],
  A5: ['hazard', 'a beam'],
  A6: ['enemy', 'a purple ninja'],
  AA: ['enemy', 'a flying saucer'],
  AC: ['other', 'a searchlight (area 5’s overhead map)'],
};

const raw = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')).kinds as {
  kind: number;
  id: string;
  seen: number;
  areas: number[];
  maps: string[];
  img: string | null;
  w?: number;
  h?: number;
  bytes: string[];
}[];
const objects = raw
  .filter((k) => k.img)
  .map((k) => {
    const [group, name] = N[k.id] ?? ['other', `kind $${k.id}`];
    return {
      kind: k.kind,
      id: k.id === 'hero' ? 'slot 0' : `$${k.id}`,
      name,
      group,
      item: group === 'item',
      worth: null,
      count: k.seen,
      sections: k.areas,
      // The turtle's slot is never spawned: its kind bytes are whatever its $0540 holds (its form).
      note: k.id === 'hero' ? 'slot 0, on every map' : `seen in ${k.maps.join(', ')}; spawn bytes ${k.bytes.map((b) => '$' + b).join(' ')}`,
      img: k.img,
      w: k.w,
      h: k.h,
    };
  });
const missing = raw.filter((k) => k.img && !N[k.id]).map((k) => k.id);
const file = {
  words: {
    intro:
      'Every kind of thing the run meets, read from the cartridge and drawn as the game draws it. The id is the kind byte $0440,X of the object’s slot (16 slots; the spawner fills one from a map’s 3-byte record: y, x and a kind byte, $0540,X, whose low bits pick the kind from a table by the map’s sprite set); the turtle is slot 0. The count is how many times a slot took the kind in the run; the areas are where. Names say what the picture shows; the bosses are told by their spawn bytes.',
    place: 'in the run',
    where: 'area',
    groups: {
      hero: 'The turtle: Leonardo, Raphael, Michelangelo or Donatello.',
      boss: 'The bosses at the areas’ ends (spawn bytes $B0-$DD).',
      enemy: 'The Foot Clan and the creatures of each area.',
      shot: 'What the turtle and the enemies throw and fire.',
      hazard: 'Things in the way: the dam’s bombs and seaweed, bars, walls.',
      item: 'Pick-ups in the game’s own boxes: pizza, shurikens, missiles.',
      effect: 'Flashes and rings of sparks.',
      other: 'The rest.',
    },
  },
  objects,
};
writeFileSync('out/levels/kinds.json', JSON.stringify(file, null, 1) + '\n');
console.log(`kinds.json: ${objects.length} kinds${missing.length ? `; unnamed: ${missing.join(' ')}` : ''}`);
