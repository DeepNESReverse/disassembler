/**
 * Names of the kinds (src/objects-table.ts), read off their pictures and where they stand
 * (out/levels/kinds/*.png, STATUS §8): [name, group, note?].
 */
export const GROUPS: Record<string, string> = {
  hero: 'The player: Scrooge McDuck.',
  boss: 'The bosses at the levels’ ends.',
  enemy: 'The creatures and villains of each land.',
  shot: 'Thrown or fired at Scrooge.',
  gear: 'What Scrooge picks up: diamonds, ice cream, cake, treasures, lives.',
  hazard: 'Things in the way.',
  people: 'Scrooge’s family and friends.',
  other: 'The rest.',
};

export const NAMES: Record<string, [string, string, string?]> = {
  hero: ['Scrooge McDuck', 'hero'],
};
