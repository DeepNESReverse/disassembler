/**
 * The objects' names and groups (objects-table.ts), by id: `e` + the kind for the enemy slots 2-3, `t`
 * + the kind for slots 4-6. Names are by look (each picture checked by eye, out/levels/kinds/); a
 * character's name as the game's fans know it is added only where the look leaves no doubt.
 */
export const NAMES: Record<string, string> = {
  e02: 'thug in a blue vest',
  e03: 'thug with red hair and green trousers',
  e04: 'Linda, the woman with the chain',
  e06: 'kicker in white trousers',
  e07: 'bare-chested brawler',
  e08: 'big man in olive',
  e09: 'tall man with a stick',
  e0a: 'man in a grey jacket and jeans',
  e0c: 'purple giant',
  e0f: 'bearded man in purple trousers',
  e11: 'the caped fighter (the last boss)',
  e1e: 'a black silhouette',
  t12: 'knife',
  t13: 'the tank’s shell',
  t14: 'a burst',
  t15: 'a chain',
  t16: 'flames',
  t17: 'a stick',
  t18: 'a torch’s flame',
  t19: 'thing $19 (never drawn in the run)',
  t1a: 'thing $1A (never drawn in the run)',
  t1b: 'a falling blade',
  t1c: 'thing $1C (never drawn in the run)',
  t1d: 'the chopper’s bullets',
  t1e: 'the hand that points on',
};
export const GROUPS: Record<string, string> = {
  e11: 'boss',
  e1e: 'boss',
  t12: 'gear',
  t15: 'gear',
  t17: 'gear',
  t13: 'hazard',
  t14: 'hazard',
  t16: 'hazard',
  t18: 'hazard',
  t1b: 'hazard',
  t1d: 'hazard',
  t1e: 'other',
};
