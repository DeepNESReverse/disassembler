/**
 * What each kind of object is (STATUS §5). A kind is the low 5 bits of `$0600+slot`; its handler is
 * the word at `$E681/$E6A1` + kind (fixed bank, dispatched by `$A225` in bank 13). The look also
 * depends on the graphics set `$03E0` the maker gives it: on the streets `$95A0` + kind, in the
 * sewers and the mall (the placed list) `$9A78` + kind — so a kind can be two things; an id is
 * 'k' + the kind, plus '-' + the set when it is not the street one.
 *
 * The six heroes are the menu's choices `$E7` = 0-5 → kind `$D777,X` (8 4 9 1 6 7), first animation
 * `$D473,X`, sprite CHR `$D77D,X` (R2, R2 + 1: RAM `$77/$78`) — `$80F8`. They are named as the game's
 * opening screen names them, told apart by the run's `$E7` against the TAS author's notes
 * (tasvideos.org/7912S): 5 on the streets = Ms. Megawatt, 0 at the blimp (13238) and the Robosaurs
 * = Toolbox, 1 at the mall boss (17352) and in the factory = Buzzsaw Girl, 4 at Dr. Mayhem (35449) =
 * Radium Dog, 2 (12431, the monkey picture) = Monkey Kid; 3 is never picked (Jet Headstrong, the one
 * left of the opening's playable heroes; Atom Ed is no menu choice). A thing a slot throws is kind
 * + `$10` in slot + 16 (`$D156`).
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
  k08: ['Toolbox', 'hero', '$E7 = 0; his upgrade jumps (the blimp, the Robosaurs, the Monster Maker)'],
  k04: ['Buzzsaw Girl', 'hero', '$E7 = 1; rides her saw'],
  k09: ['Monkey Kid', 'hero', '$E7 = 2'],
  k01: ['Jet Headstrong', 'hero', '$E7 = 3, never picked by the TAS, so never drawn here (unproven which hero)'],
  k06: ['Radium Dog', 'hero', '$E7 = 4; the TAS’s hero against Dr. Mayhem'],
  k07: ['Ms. Megawatt', 'hero', '$E7 = 5; the TAS’s hero on the streets and against the sewer birds'],
  k14: ['Buzzsaw Girl’s saw', 'shot', 'kind $04 + $10'],
  k17: ['Ms. Megawatt’s lightning', 'shot', 'kind $07 + $10'],
  k19: ['Monkey Kid’s banana', 'shot', 'kind $09 + $10'],
  k02: ['skeleton robot', 'enemy', 'the streets’ monster from the first street on ($9436 at random, $9590)'],
  k0a: ['grey robot', 'enemy', 'the streets’ monster once six streets are clear ($07FA ≥ 6)'],
  k0b: ['hover robot', 'enemy', 'the streets’ monster once three streets are clear (slot 2 only); also dropped at the blimp ($948B)'],
  k12: ['skeleton robot’s shot', 'shot', 'kind $02 + $10'],
  k1a: ['grey robot’s shot', 'shot', 'kind $0A + $10'],
  k1b: ['hover robot’s shot', 'shot', 'kind $0B + $10'],
  'k0d-17': ['Robosaurus', 'enemy', 'the Mega Mall’s three floors'],
  'k0d-27': ['Robosaurus’s mini dino', 'enemy', 'what a Robosaurus left alone sends out'],
  'k1d-15': ['Robosaurus’s shot', 'shot'],
  k05: ['the mall boss', 'boss', 'the head with a gun, Mega Mall floor 3 (area $15)'],
  'k05-27': ['the mall boss’s wreck', 'effect', 'kind $05 with graphics $27 as it falls apart (frame 18075)'],
  k15: ['the mall boss’s bullet', 'shot', 'kind $05 + $10'],
  'k0a-00': ['sewer lizard', 'enemy', 'the sewers’ walker; also made by the Monster Maker ($9862)'],
  'k0b-00': ['sewer bird', 'enemy', 'the sewers’ flyer'],
  'k1b-00': ['sewer bird’s shot', 'shot', 'kind $0B + $10'],
  k18: ['boss target', 'boss', 'a fixed slot (no animation, $06C0 = $FF) where a boss drawn in the background is hit: the blimp on C Street ($C2F2, slot 4), the Mutant Monster Maker under 2nd Street ($9801, slot 9), the mall boss’s room, Proto Cola Factory 3; the picture is its frame on C Street'],
  'k03-10': ['Monkey Kid clone', 'boss', 'Proto Cola Factory 1, two (25 hits each by the TAS author’s count)'],
  'k0d-25': ['Toolbox clone', 'boss', 'Proto Cola Factory 2, two'],
  'k02-00': ['Buzzsaw Girl clone', 'boss', 'Proto Cola Factory 3, two'],
  'k13-10': ['Monkey Kid clone’s banana', 'shot', 'kind $03 + $10'],
  'k12-00': ['Buzzsaw Girl clone’s saw', 'shot', 'kind $02 + $10'],
  'k0c-11': ['Dr. Mayhem', 'boss', 'seen in Proto Cola Factory 3 ("FOLLOW ME IF YOU DARE") and fought on 1st Ave ($AE8E)'],
  'k1c-03': ['factory ring', 'hazard', 'five at a time in Proto Cola Factory 1-3 ($9CBE: an empty slot of 4-9 refilled while $070B = 0)'],
  k0f: ['menu icon', 'other', 'made by the hero menu’s code ($8892, frame from $8B8C), shown over the field'],
  k10: ['shadow', 'effect', 'kind $10 ($8781, $9F60): a black oval under a slot'],
  'k10-12': ['shadow', 'effect', 'kind $10 with graphics $12'],
  k1f: ['hit flash', 'effect', 'where a blow lands: slot 16 + the struck slot, or 31 ($C740)'],
  'k00-07': ['doorway shade', 'effect', 'slot 15: a black block over the hero’s column while the hero stands in a doorway ($8E53: ground $0660 < $12)'],
};

/** The kinds the page puts where the run met them (src/objects.ts 'run'): the monsters and bosses, not the heroes, shots or flashes. */
export const SHOWN = new Set([0x02, 0x03, 0x05, 0x0a, 0x0b, 0x0c, 0x0d]);
