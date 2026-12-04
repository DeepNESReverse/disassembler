/**
 * What each kind of object and item box is (STATUS §9). The item boxes' four weapons are named as
 * the game names them in the status bar ("ITEM-PUNCH"): the 8-byte names at `$C30D` (fixed bank,
 * PRG `$1C30D`, the bar's font `$E5` = A), read by `$C300` with the weapon `$07BA`; the box handlers
 * (`$CB01`: seven addresses, one a kind) set `$051F` = `$80` + weapon for kinds 0-3. Kinds 4-6 add a
 * life (`$0504` + 1, at most 9), one LIFE bar segment (`$0C` + 1, at most 10) and the whole bar
 * (`$0C` = 10). The game names no enemy: those are named by their pictures (src/objects-table.ts);
 * kinds `$14` and `$15`, which lay no sprite, by the hit points the known codes "The final Predator /
 * The Predator dies with one hit" change (`$F8F8`, `$F8F9`: `$F8E4` + kind, STATUS §10).
 */
export type Group = 'enemy' | 'boss' | 'weapon' | 'pickup';
export const NAMES: Record<string, [name: string, group: Group, note?: string]> = {
  i00: ['PUNCH', 'weapon', 'the bare fist (the weapon every stage starts with but four)'],
  i01: ['MC.GUN', 'weapon', 'machine gun'],
  i02: ['PINE', 'weapon', 'pineapple: grenades'],
  i03: ['LASER', 'weapon'],
  i04: ['extra life', 'pickup', 'lives + 1, at most 9'],
  i05: ['LIFE + 1', 'pickup', 'one segment of the LIFE bar, at most 10'],
  i06: ['LIFE full', 'pickup', 'the whole LIFE bar'],
  o00: ['soldier (green)', 'enemy'],
  o01: ['soldier (khaki)', 'enemy'],
  o02: ['soldier (red)', 'enemy'],
  o03: ['crawler (red)', 'enemy'],
  o04: ['crawler (green)', 'enemy'],
  o05: ['bug (blue)', 'enemy'],
  o06: ['spider (pink)', 'enemy'],
  o07: ['weed creature', 'enemy'],
  o08: ['fanged blob (red)', 'enemy'],
  o09: ['jellyfish (green)', 'enemy'],
  o0a: ['shell creature (green)', 'enemy'],
  o0b: ['winged thing', 'enemy'],
  o0c: ['blob (blue)', 'enemy'],
  o0d: ['ring creature (green)', 'enemy'],
  o0e: ['ball (grey)', 'enemy'],
  o0f: ['worm (red)', 'enemy'],
  o10: ['ball (pink)', 'enemy'],
  o11: ['bird (blue)', 'enemy'],
  o12: ['rock (blue)', 'enemy'],
  o13: ['blob (grey)', 'enemy'],
  o14: ['the final Predator', 'boss', 'placed once, at the end of stage 30; its hit points $26 at $F8F8 (the spawner takes them from $F8E4 + kind, $E463); draws no sprite of the object drawer'],
  o15: ['the Predator', 'boss', 'placed near the right end of twelve stages, cloaked: no sprite of the object drawer; hit points $0F at $F8F9'],
};
