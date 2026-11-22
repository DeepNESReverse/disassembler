/**
 * The objects' names and groups (objects-table.ts), by id: `h` + the kind for the player's slot, `e` +
 * the kind for the enemy slots 2-3, `t` + the kind for slots 4-7 and 9. Names are the game's own where
 * it writes them (the status bar's names, `BILLY JIMMY RANZOU CHIN HIRUKO` at bank 8 `$9B98` read by
 * `$74 × 8`; the PLAYER SELECT screen's BILLY LEE, CHIN SEIMEI, YAGYU RANZOU; the dialogue's BRETT,
 * HIRUKO, CHIN, RANZOU: STATUS §7), else by look (each picture checked by eye, out/levels/kinds/).
 */
export const NAMES: Record<string, string> = {
  h00: 'Billy Lee',
  h02: 'Yagyu Ranzou (once he has joined)',
  h03: 'Chin Seimei (once he has joined)',
  e04: 'Hiruko, the fortune teller',
  e05: 'thug in a red shirt and grey trousers',
  e06: 'thug with a mohawk',
  e07: 'bearded giant in a vest (America’s boss)',
  e08: 'Yagyu Ranzou (Japan’s boss)',
  e09: 'Chin Seimei (China’s boss)',
  e0a: 'ninja in brown',
  e0b: 'thug in purple trousers',
  e0c: 'thug in green trousers with a knife',
  e0d: 'ninja in purple',
  e0e: 'bare-chested fighter (Italy’s boss)',
  e0f: 'boxer in red trousers',
  'e15-a0': 'Brett, on the dojo’s floor',
  'e15-a6': 'spikes out of the floor',
  e19: 'the woman on the throne (the last boss)',
  e1a: 'mummy',
  t12: 'knife',
  t13: 'bottle',
  t18: 'sai',
};
export const GROUPS: Record<string, string> = {
  e04: 'other',
  e07: 'boss',
  e08: 'boss',
  e09: 'boss',
  e0e: 'boss',
  e19: 'boss',
  'e15-a0': 'other',
  'e15-a6': 'hazard',
  t12: 'gear',
  t13: 'gear',
  t18: 'gear',
};
