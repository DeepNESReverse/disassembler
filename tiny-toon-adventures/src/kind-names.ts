/**
 * The objects table's names and groups (STATUS §8): out/levels/kinds-raw.json (src/objects-table.ts)
 * → out/levels/kinds.json for xrom's Objects chapter. A name says what the picture shows, where the
 * game itself does not name it; the bosses are told by the part they are met in (part n = 5 of each
 * round, `$F162`), the items by what the run's RAM does when one is taken (STATUS §9), Montana Max
 * by the game's own story text (bank 11, `$B800`).
 *   node --experimental-strip-types --no-warnings src/kind-names.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fixed } from './level.ts';

type Group = 'hero' | 'boss' | 'enemy' | 'people' | 'hazard' | 'item' | 'gear' | 'effect' | 'other';
const N: Record<string, [Group, string]> = {
  'hero-0': ['hero', 'Buster Bunny (slot $0F, character $2B = 0)'],
  'hero-3': ['hero', 'Furrball, the partner the run takes in round 6 (character $2B = 3)'],
  '01': ['effect', 'a splash'],
  '03': ['hazard', 'a heart flying from the girl in the room before each stage’s end'],
  '04': ['hazard', 'a falling cone'],
  '05': ['other', 'a red block (round 3)'],
  '08': ['gear', 'a door'],
  '09': ['effect', 'a flash: an enemy hit'],
  '0A': ['hazard', 'a white ball (round 6)'],
  '0B': ['gear', 'a grey block (round 4’s boss)'],
  '0C': ['boss', 'round 1’s boss, on a skateboard'],
  '0D': ['boss', 'round 2’s boss, the pirate captain'],
  '0E': ['boss', 'round 3’s boss'],
  '0F': ['boss', 'round 4’s boss, the giant ape'],
  '10': ['boss', 'Montana Max, the last boss (round 6)'],
  '11': ['enemy', 'a pink cat'],
  '12': ['enemy', 'a dog’s head peeking out'],
  '13': ['enemy', 'a green snake'],
  '17': ['hazard', 'a rolling barrel (round 2)'],
  '19': ['gear', 'a pink platform'],
  '1A': ['hazard', 'icicles'],
  '1B': ['hazard', 'a spiked ball'],
  '1C': ['hazard', 'a spiked ball'],
  '1E': ['enemy', 'a fish skeleton'],
  '1F': ['hazard', 'a chandelier'],
  '21': ['people', 'the girl who chases Buster with hearts (Elmyra), in each stage’s end room'],
  '24': ['enemy', 'a hooded ghost'],
  '25': ['hazard', 'a spring'],
  '27': ['item', 'a little Buster figure'],
  '29': ['effect', 'a bubble'],
  '2A': ['enemy', 'a soot ball (Wacky Land)'],
  '2B': ['enemy', 'a soot ball (Wacky Land)'],
  '2C': ['enemy', 'a soot ball (Wacky Land)'],
  '2E': ['enemy', 'a soot ball (Wacky Land)'],
  '2F': ['enemy', 'a soot ball (Wacky Land)'],
  '31': ['enemy', 'a soot ball (Wacky Land)'],
  '34': ['enemy', 'a rat, flattened'],
  '35': ['enemy', 'a rat'],
  '36': ['enemy', 'a rat'],
  '37': ['enemy', 'a rat'],
  '38': ['enemy', 'a rat'],
  '39': ['enemy', 'a blue rat'],
  '3A': ['enemy', 'a white bulldog'],
  '3B': ['enemy', 'a vulture'],
  '3C': ['enemy', 'a jack-o’-lantern'],
  '3D': ['enemy', 'a jack-o’-lantern'],
  '3E': ['enemy', 'a red fish'],
  '3F': ['enemy', 'a jellyfish'],
  '40': ['enemy', 'a red-hooded diver'],
  '41': ['enemy', 'a red-hooded diver'],
  '42': ['enemy', 'a pirate in a headscarf'],
  '43': ['enemy', 'a pirate in a headscarf'],
  '44': ['enemy', 'a yellow lizard'],
  '46': ['enemy', 'a yellow lizard, leaping'],
  '47': ['enemy', 'a yellow lizard'],
  '48': ['enemy', 'a black-and-white cat'],
  '49': ['enemy', 'a grey owl'],
  '4A': ['enemy', 'a grey owl'],
  '4C': ['enemy', 'a blue bird'],
  '4D': ['enemy', 'a blue bird'],
  '4E': ['enemy', 'a tiger'],
  '4F': ['enemy', 'a pink creature with a crown'],
  '51': ['enemy', 'a dolphin'],
  '52': ['effect', 'sparkles'],
  '53': ['hazard', 'a thrown football'],
  '54': ['enemy', 'a football player'],
  '55': ['enemy', 'a white ghost dog'],
  '56': ['item', 'a gold coin'],
  '5A': ['enemy', 'a grey shadow'],
  '5B': ['enemy', 'a butler in black (round 6)'],
  '5C': ['enemy', 'a butler in black (round 6)'],
  '5D': ['gear', 'a locked door (round 6): one of the bosses’ keys opens it'],
  '5E': ['enemy', 'a pink flower creature'],
  '73': ['enemy', 'a small green bird'],
  '74': ['item', 'a ball with a star'],
  '75': ['effect', 'a puff of smoke'],
  '76': ['item', 'a heart'],
  '77': ['item', 'a key: each boss leaves one (the keys $07E2 + 1), round 6’s doors take them'],
  '78': ['effect', 'a small bubble'],
  '81': ['gear', 'a moving block'],
  '83': ['gear', 'a moving block'],
  '84': ['gear', 'a moving block'],
  '85': ['gear', 'a moving block'],
  '86': ['gear', 'a moving block'],
  '87': ['gear', 'a moving block'],
  '88': ['gear', 'a moving block'],
  '89': ['gear', 'a moving block'],
  '8A': ['gear', 'a moving block, grey'],
  '8B': ['gear', 'a checkered block'],
  '8C': ['gear', 'a checkered block'],
  '8D': ['gear', 'a checkered block'],
  '8E': ['gear', 'a checkered block'],
  '8F': ['gear', 'a checkered block'],
  '90': ['gear', 'an M block (round 6)'],
  '91': ['gear', 'an M block (round 6)'],
  '92': ['gear', 'an M block (round 6)'],
  '93': ['gear', 'an M block (round 6)'],
  '98': ['gear', 'a blue balloon'],
  '99': ['gear', 'a blue balloon'],
  '9A': ['effect', 'a spark'],
  '9B': ['gear', 'a blue balloon'],
  '9C': ['gear', 'a blue balloon'],
};

const raw = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')).kinds as {
  kind: number;
  id: string;
  seen: number;
  parts: number[];
  sections: number[];
  img: string | null;
  w?: number;
  h?: number;
}[];
const roundOf = (part: number) => fixed(0xf162 + part) >> 4;
const h2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
const objects = raw
  .filter((k) => k.img)
  .map((k) => {
    const [group, name] = N[k.id] ?? ['other', `kind $${k.id}`];
    const parts = k.parts.map((p) => `${roundOf(p)}-${fixed(0xf162 + p) & 15}`);
    return {
      kind: k.kind,
      id: k.id.startsWith('hero') ? 'slot $0F' : `$${k.id}`,
      name,
      group,
      item: group === 'item',
      worth: null,
      count: k.seen,
      sections: [...new Set(k.parts.map(roundOf))],
      note: k.id.startsWith('hero') ? 'the player, on every part' : `seen in parts ${parts.join(', ')}; sections ${k.sections.map(h2).join(' ')}`,
      img: k.img,
      w: k.w,
      h: k.h,
    };
  });
const missing = raw.filter((k) => k.img && !N[k.id]).map((k) => k.id);
const file = {
  words: {
    intro:
      'Every kind of thing the run meets, read from the cartridge and drawn as the game draws it. The id is the kind byte $0440,X of the object’s slot (16 slots; the spawner fills slots $0A-$00 from a section’s list of 3-byte records: kind, x, y); the player is slot $0F. The count is how many times a slot took the kind in the run; the rounds are where. Names say what the picture shows.',
    place: 'in the run',
    where: 'round',
    groups: {
      hero: 'Buster, and the partner he turns into.',
      boss: 'The bosses at the rounds’ ends.',
      enemy: 'The creatures of each round.',
      people: 'The girl in the rooms before each stage’s end.',
      hazard: 'Things in the way: barrels, spiked balls, icicles, hearts thrown.',
      item: 'What Buster takes: keys, hearts, coins.',
      gear: 'Doors, moving blocks, balloons.',
      effect: 'Flashes, splashes and puffs.',
      other: 'The rest.',
    },
  },
  objects,
};
writeFileSync('out/levels/kinds.json', JSON.stringify(file, null, 1) + '\n');
console.log(`kinds.json: ${objects.length} kinds${missing.length ? `; unnamed: ${missing.join(' ')}` : ''}`);
