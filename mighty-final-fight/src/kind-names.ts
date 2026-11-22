/**
 * The objects' names and groups (objects-table.ts), by id: `h` + the character (`$34`) for the hero's
 * slot; `t` + the type a spawn list or a thrower gives (`$0320` before the birth); `w` + the set an
 * object born as type 0 is given (a wave's enemy, STATUS §6). Names by look, each picture checked by eye
 * (out/levels/kinds/); the bosses by their Final Fight names, which their looks match.
 *
 * A type is drawn with a set of its own (`$20`-`$35`, a character's sprites) or with another type's set:
 * types `$40`-`$5E` are second looks of the `$2x/$3x` characters (`$40` → set `$21`, `$43`/`$49` → `$22`,
 * `$56` → `$23`, `$5C` → `$24`, `$59` → `$25`, `$47` → `$27`, `$4A` → `$28`, `$42` → `$31`, `$45`/`$4B` →
 * `$32`, `$5E` → `$34`; `$37` → `$26`, `$38` → `$30`, `$3D` → `$2A`, `$3E` → `$34`:
 * `src/experiments/birth-types.ts`, the sets each type's slot takes).
 */
export const NAMES: Record<string, string> = {
  h00: 'Cody (character 0)',
  h01: 'Guy (character 1, the run’s)',
  h02: 'Haggar (character 2)',
  i60: 'apple: +32 energy (24 experience when full)',
  i61: 'roast meat: fills the energy (32 experience when full)',
  i5e: 'a thing to pick up in round 4’s lift (set $69)',
  t21: 'punk with a headband',
  t27: 'punk with a headband, in blue',
  t31: 'punk with a headband (set $31)',
  t40: 'punk with a headband (type $40)',
  t47: 'punk with a headband, in blue (type $47)',
  w21: 'punk with a headband (a wave’s)',
  w27: 'punk with a headband, in blue (a wave’s)',
  w31: 'punk with a headband (set $31, a wave’s)',
  t22: 'thug in purple trousers',
  t28: 'thug in purple trousers (set $28)',
  t32: 'thug in purple trousers (set $32)',
  t45: 'thug in purple trousers (type $45)',
  t49: 'thug in purple trousers (type $49)',
  t4a: 'thug in purple trousers (type $4A)',
  t4b: 'thug in blue trousers (type $4B)',
  t43: 'thug carrying a rock',
  w22: 'thug in purple trousers (a wave’s)',
  w28: 'thug in purple trousers (set $28, a wave’s)',
  w32: 'thug in purple trousers (set $32, a wave’s)',
  t29: 'brawler in a jacket',
  t33: 'brawler in a jacket, kicking',
  w29: 'brawler in a jacket (a wave’s)',
  w33: 'brawler in a jacket (set $33, a wave’s)',
  w3b: 'brawler in blue (type $3B, a wave’s)',
  t56: 'soldier in green',
  w23: 'soldier in purple (a wave’s)',
  t24: 'hooded knife man',
  t34: 'hooded knife man, in blue',
  t5c: 'hooded knife man (type $5C)',
  t5e: 'hooded knife man (type $5E)',
  t3d: 'hooded knife man rolling',
  t3e: 'hooded knife man rolling, in pink',
  w24: 'hooded knife man (a wave’s)',
  w3e: 'hooded knife man rolling (a wave’s)',
  t20: 'woman in purple',
  t30: 'woman in purple (set $30)',
  t37: 'leaping woman in blue',
  t38: 'leaping woman, grey-haired',
  w20: 'woman in purple (a wave’s)',
  w30: 'woman in purple (set $30, a wave’s)',
  t25: 'big shirtless brute',
  t2b: 'big shirtless brute, in blue',
  t35: 'big shirtless brute, in red',
  t59: 'big shirtless brute (type $59)',
  w35: 'big shirtless brute, in red (a wave’s)',
  w6b: 'big shirtless brute (set $6B, round 4’s lift)',
  t68: 'Damnd, before the fight (the end of round 1-2)',
  t80: 'Damnd, round 1’s boss',
  t81: 'Sodom, round 2’s boss',
  t90: 'Wong Who, round 3’s boss (again in round 5)',
  t83: 'Sodom in red, round 4’s boss (again in round 5)',
  t74: 'Belger, the last boss',


  t91: 'rolling barrel',
  t72: 'oil drum (the bonus stages)',
  w2e: 'thrown knife',
  t06: 'thrown knife (rounds 4-5)',
  w6f: 'GO sign',
  t62: 'the lift’s floor sign',
  t63: 'the lift’s lights',

  t6e: 'the boss fight’s lock (drawn only as a dot)',
};

const enemy = Object.keys(NAMES).filter((k) => /^(t2|t3|t4|t5|w2|w3|w6b)/.test(k) && !['t2e'].includes(k));
export const GROUPS: Record<string, string> = {
  h00: 'hero',
  h01: 'hero',
  h02: 'hero',
  i60: 'food',
  i61: 'food',
  i5e: 'food',
  ...Object.fromEntries(enemy.map((k) => [k, 'enemy'])),
  t68: 'boss',
  t80: 'boss',
  t81: 'boss',
  t90: 'boss',
  t83: 'boss',
  t74: 'boss',


  t91: 'gear',
  t72: 'gear',
  w2e: 'gear',
  t06: 'gear',
};

export const WORDS = {
  intro:
    'Everything the run meets, kind by kind, read from the cartridge and drawn as the game draws it. A part’s spawn list (bank 8) puts its entries into the enemy slots as the camera reaches them, each with a type from its kind’s record; waves and throwers fill the slots too. The id is the type an object is born as, or, for a wave’s enemy born as type 0, the sprite set it is given.',
  place: 'sent in the run',
  where: 'round',
  groups: {
    hero: 'The three heroes: the character byte `$34` picks Cody (0), Guy (1, the run’s) or Haggar (2).',
    boss: 'The rounds’ bosses.',
    enemy: 'The enemies.',
    food: 'Things to pick up: food gives energy back, or experience when the energy is full.',
    gear: 'What is thrown, rolled and broken.',
    other: 'The rest.',
  },
};

/** A frame of one's own choosing for a kind's picture (objects-table.ts `PICK`). */
export const PICKS: Record<string, number> = {};
