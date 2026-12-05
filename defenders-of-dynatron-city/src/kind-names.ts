/**
 * What each kind of object is (STATUS §5). A kind is the low 5 bits of `$0600+slot`; its handler is
 * the word at `$E681/$E6A1` + kind (fixed bank, dispatched by `$A225` in bank 13). The look also
 * depends on the graphics set `$03E0` the maker gives it: on the streets `$95A0` + kind, in the
 * sewers and the mall (the placed list) `$9A78` + kind — so a kind can be two things; an id is
 * 'k' + the kind, plus '-' + the set when it is not the street one.
 *
 * The six heroes are the menu's choices `$E7` = 0-5 → kind `$D777,X` (8 4 9 1 6 7), first animation
 * `$D473,X`, sprite CHR `$D77D,X` (R2, R2 + 1: RAM `$77/$78`) — `$80F8`. The game's text names no
 * one: the heroes are named as the game's box and manual name them, by their pictures (Jet
 * Headstrong's flame, Buzzsaw Girl's saw, Monkey Kid's tail …); a thing a slot throws is kind + `$10`
 * in slot + 16 (`$D156`).
 */
import { banked } from './level.ts';

/** A kind's id: 'k' + the kind, and '-' + its graphics set when that is not the streets' (`$95A0` + kind). */
export const kindId = (kind: number, set: number) => {
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return 'k' + hex(kind) + (set === banked(8, 0x95a0 + kind) ? '' : '-' + hex(set));
};
/** The placed list's graphics set for a kind (`$9927`: `$9A78` + kind). */
export const listSet = (kind: number) => banked(8, 0x9a78 + kind);

/** The groups of the site's Objects table (xrom objectKinds.ts). */
export type Group = 'hero' | 'enemy' | 'boss' | 'shot' | 'effect' | 'hazard' | 'other';
export const NAMES: Record<string, [name: string, group: Group, note?: string]> = {
  k01: ['hero $E7 = 3', 'hero', 'never drawn here: the TAS never picks it'],
  k04: ['hero on a wheel', 'hero', '$E7 = 1; named by its picture'],
  k06: ['hero $E7 = 4', 'hero', 'never drawn here: the TAS never picks it'],
  k07: ['Jet Headstrong', 'hero', 'the flaming hair ($E7 = 5)'],
  k08: ['Buzzsaw Girl', 'hero', 'the saw on her head ($E7 = 0)'],
  k09: ['Monkey Kid', 'hero', '$E7 = 2'],
  k17: ['Jet Headstrong’s flame', 'shot', 'thrown by kind $07 into slot + 16'],
  k19: ['Monkey Kid’s banana', 'shot', 'thrown by kind $09 into slot + 16'],
  k02: ['skeleton', 'enemy', 'the streets’ commonest monster, made at random at the screen’s edge ($9436)'],
  k12: ['skeleton’s spark', 'shot', 'thrown by kind $02 into slot + 16'],
  'k02-00': ['factory lady', 'enemy', 'kind $02 with the list’s graphics $00: Proto Cola Factory 3 (area $12)'],
  'k03-10': ['factory monkey', 'enemy', 'Proto Cola Factory 1 (area $10)'],
  'k0d-25': ['factory muscleman', 'enemy', 'Proto Cola Factory 2 (area $11)'],
  'k0a-00': ['sewer lizard', 'enemy', 'the sewers’ walker; also made by the Monstermaker ($9862)'],
  'k0b-00': ['sewer flyer', 'enemy', 'four in a column or two apart, drifting left from where the list puts them; never drawn whole here (unproven what it looks like)'],
  'k1c-03': ['factory ring', 'hazard', 'five at a time in Proto Cola Factory 1-3 ($9CBE: an empty slot of 4-9 refilled while $070B = 0)'],
  k1f: ['hit flash', 'effect', 'where a blow lands: slot 16 + the struck slot, or 31 ($C740)'],
  'k00-07': ['doorway shade', 'effect', 'slot 15: a black block over the hero’s column while the hero stands in a doorway ($8E53: ground $0660 < $12)'],
  k18: ['fixed thing', 'boss', 'no animation ($06C0 = $FF): its frame is the maker’s ($06E0); the Monstermaker in the sewer under 2nd Street (frame $A3, $9801), C Street’s slot 4 ($C2F2, hidden at y $F8 in the run)'],
};

/** The kinds the page puts where the run met them (src/objects.ts 'run'): the monsters, not the hero, shots or flashes. */
export const SHOWN = new Set([0x02, 0x03, 0x0a, 0x0b, 0x0c, 0x0d]);
