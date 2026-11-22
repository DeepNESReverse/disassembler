/**
 * The objects table's names and groups (STATUS §8): out/levels/kinds-raw.json (src/objects-table.ts)
 * → out/levels/kinds.json for xrom's Objects chapter. A name says what the picture shows; the items
 * are named by what their pickup does (`$DD0E`, STATUS §9: the special moves by the Galoob code book's
 * names for the counts at `$DFD4-$DFD7`); a boss is a kind met where the boss's life bar `$39` runs
 * (areas `$08`, `$0C`, `$10`, `$16`, `$1E`, `$20`).
 *   node --experimental-strip-types --no-warnings src/kind-names.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';

type Group = 'hero' | 'boss' | 'enemy' | 'shot' | 'hazard' | 'money' | 'gear' | 'item' | 'family' | 'sign' | 'platform' | 'effect' | 'other';
const N: Record<string, [Group, string]> = {
  hero: ['hero', 'Jackie (slot 0)'],
  '00': ['effect', 'the sparkle of Jackie’s blow'],
  '01': ['platform', 'a cloud Jackie rides (the last stage)'],
  '02': ['enemy', 'a monk boy in pink'],
  '03': ['enemy', 'a bare-chested fighter'],
  '04': ['enemy', 'a fighter in purple'],
  '06': ['enemy', 'a leaping tiger'],
  '08': ['other', 'kind $08 (area $1E; never drawn)'],
  '09': ['other', 'kind $09 (area $1E; never drawn)'],
  '0A': ['family', 'the old master on his cloud'],
  '0B': ['enemy', 'a hawk'],
  '0C': ['enemy', 'a ninja with a sword'],
  '0D': ['enemy', 'a masked fighter with a fan'],
  '0E': ['hazard', 'a jar a snake comes out of'],
  '0F': ['shot', 'a straw hat thrown'],
  '10': ['shot', 'an arrow'],
  '11': ['enemy', 'a small fish'],
  '12': ['enemy', 'a leaping fish'],
  '13': ['shot', 'a fireball'],
  '14': ['hazard', 'a bamboo pole that swings out'],
  '15': ['enemy', 'a monk with a staff'],
  '17': ['enemy', 'a red bird'],
  '18': ['enemy', 'a fire-breathing fighter'],
  '19': ['enemy', 'a blue ghost'],
  '1A': ['hazard', 'a spiked ball'],
  '1B': ['shot', 'a dart'],
  '1C': ['hazard', 'a falling icicle'],
  '1D': ['enemy', 'a green kappa'],
  '1E': ['enemy', 'a crab'],
  '1F': ['shot', 'a snowball'],
  '20': ['enemy', 'a yeti'],
  '21': ['shot', 'a red crescent blade'],
  '22': ['hazard', 'a spiked pink orb'],
  '23': ['enemy', 'a red demon with a torch'],
  '25': ['enemy', 'a red moth'],
  '26': ['enemy', 'a stone statue that comes alive'],
  '27': ['boss', 'a skeletal dragon (area $1E)'],
  '28': ['effect', 'a star'],
  '29': ['platform', 'a small cloud'],
  '2A': ['other', 'kind $2A (area $05, one sprite)'],
  '2B': ['other', 'kind $2B (area $05, one sprite)'],
  '2C': ['other', 'kind $2C (area $05, one sprite)'],
  '2E': ['platform', 'stones that fall when stood on'],
  '30': ['hazard', 'lava sparks'],
  '34': ['enemy', 'a skull bat'],
  '39': ['effect', 'the puff of a beaten enemy'],
  '3A': ['item', 'a bell: rung while it carries 5-7 it opens a bonus stage ($DDBA)'],
  '3B': ['family', 'the old master'],
  '3C': ['shot', 'a red ball (the last boss)'],
  '3F': ['item', 'a jade orb: +1 to $0704; the 30th fills the five balls $0703 and the life'],
  '40': ['boss', 'a skull machine (area $1D)'],
  '41': ['item', 'the Tornado Attack: 7 uses ($DFD4)'],
  '42': ['item', 'the 180° Spin Kick: 9 uses ($DFD5)'],
  '44': ['item', 'the Sky Attack: 7 uses ($DFD7)'],
  '46': ['shot', 'a seed'],
  '47': ['boss', 'the last boss’s whip'],
  '49': ['enemy', 'a fish'],
  '4B': ['boss', 'the last boss’s thread'],
  '4C': ['platform', 'a log'],
  '4D': ['boss', 'the giant’s left hand (stage 1)'],
  '4E': ['boss', 'the giant’s right hand (stage 1)'],
  '4F': ['enemy', 'a green worm'],
  '50': ['platform', 'a giant turtle'],
  '51': ['platform', 'a giant turtle'],
  '52': ['platform', 'a giant turtle'],
  '53': ['platform', 'a giant turtle'],
  '54': ['platform', 'a giant turtle'],
  '55': ['platform', 'a giant turtle, its head in'],
  '56': ['platform', 'a giant turtle'],
  '57': ['gear', 'a frog: kicked, it gives a special move or a bowl ($B880)'],
  '58': ['gear', 'a frog: kicked, it always gives an energy bowl ($B880)'],
  '59': ['gear', 'a frog: kicked, it gives a special move ($B880)'],
  '5A': ['gear', 'a frog: kicked, it gives a special move ($B880)'],
  '5B': ['effect', 'smoke'],
  '5C': ['hazard', 'a red spiked ball'],
  '5D': ['boss', 'the stage 2 boss’s pole'],
  '5E': ['hazard', 'a ring of fire'],
  '5F': ['hazard', 'a ring of fire'],
  '60': ['enemy', 'a green cone shell'],
  '61': ['hazard', 'a spiked ball'],
  '62': ['hazard', 'a fire'],
  '63': ['hazard', 'a fire'],
  '64': ['platform', 'a chain of stones'],
  '65': ['enemy', 'a monk with a staff'],
  '66': ['platform', 'a chain of stones'],
  '67': ['enemy', 'a red bird with green wings'],
  '69': ['boss', 'the last boss’s orb'],
  '6B': ['other', 'kind $6B (area $0F, one sprite)'],
  '6C': ['boss', 'the giant’s face (stage 1)'],
  '6D': ['shot', 'the giant’s ball'],
  '70': ['platform', 'a log'],
  '71': ['enemy', 'a snake'],
  '72': ['boss', 'a green ogre (area $1E)'],
  '73': ['hazard', 'a red lantern'],
  '74': ['other', 'kind $74 (area $16; never drawn)'],
  '75': ['boss', 'the stage 4 boss’s tentacle'],
  '76': ['boss', 'the stage 4 boss’s eye'],
  '77': ['boss', 'the stage 2 boss’s arm'],
  '78': ['boss', 'the stage 2 boss’s face'],
  '79': ['boss', 'the stage 2 boss’s pole'],
  '7A': ['boss', 'the green dragon (stage 3)'],
  '7D': ['hazard', 'rings of fire'],
  '7F': ['family', 'Jackie’s sister'],
  FF: ['effect', 'a flash'],
};

const raw = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')).kinds as {
  kind: number;
  id: string;
  seen: number;
  parts: number[];
  carries: number[];
  img: string | null;
  w?: number;
  h?: number;
}[];
/** The stage an area is in (`$9B5D`). */
const stageOf = (c5: number) => (c5 < 0x0a ? 1 : c5 < 0x0e ? 2 : c5 < 0x11 ? 3 : c5 < 0x18 ? 4 : 5);
const h2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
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
      sections: [...new Set(k.parts.map(stageOf))],
      note: k.id === 'hero' ? 'Jackie, in every area' : `seen in areas ${k.parts.map((p) => '$' + h2(p)).join(', ')}`,
      img: k.img,
      w: k.w,
      h: k.h,
    };
  });
const missing = raw.filter((k) => k.img && !N[k.id]).map((k) => k.id);
const file = {
  words: {
    intro:
      'Every kind of thing the run meets, read from the cartridge and drawn as the game draws it. The id is the kind byte $0650,X of the object’s slot (16 slots; the spawner at $F4C9 sets it, and it picks the kind’s record at bank 8’s $8003); Jackie is slot 0. The count is how many times a slot took the kind in the run; the stages are where. Names say what the picture shows; the items what their pickup does.',
    place: 'in the run',
    where: 'stage',
    groups: {
      hero: 'Jackie.',
      boss: 'The bosses at the stages’ ends, where the boss’s life bar runs.',
      enemy: 'The fighters and creatures of each stage.',
      shot: 'What they throw and shoot.',
      hazard: 'Things in the way: spiked balls, fire, falling icicles.',
      item: 'What Jackie takes: the special moves, the jade orbs, the bells.',
      gear: 'The frogs that give the special moves and the bowls.',
      family: 'The old master and Jackie’s sister.',
      platform: 'What Jackie stands on: turtles, clouds, logs, falling stones.',
      effect: 'Sparkles, puffs and smoke.',
      other: 'The rest.',
    },
  },
  objects,
};
writeFileSync('out/levels/kinds.json', JSON.stringify(file, null, 1) + '\n');
console.log(`kinds.json: ${objects.length} kinds${missing.length ? `; unnamed: ${missing.join(' ')}` : ''}`);
