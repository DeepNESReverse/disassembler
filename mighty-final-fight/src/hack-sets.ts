/**
 * The hacks as Game Genie codes and held RAM cells (STATUS §8): first the known ones
 * (fceux/KNOWN-CODES.md, from GameHacking.org), each decoded here and its compare byte checked against
 * the cartridge (src/known-codes.ts: all 76 are in their bank), then our own. Every set is measured by
 * src/experiments/hack-try.ts on the run. `$C000-$FFFF` is the fixed banks 14-15, so a code there takes
 * only where it is meant; a code at `$8000-$BFFF` has its compare checked over the whole run by
 * hack-try.ts (`reads`: every read of the address over the run, which banks, which values).
 */
import { decode, type Code } from './game-genie.ts';

const G = (...codes: string[]): Code[] => codes.map(decode);
const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });

export interface Set {
  codes?: Code[];
  ram?: [number, number][];
  /** Who found it (a known code's author on GameHacking.org), or ours. */
  by?: string;
}

export const SETS: Record<string, Set> = {
  // --- The known codes (GameHacking.org, fceux/KNOWN-CODES.md), as they are. ---
  /** Start on round 2-5 (terpsfan101): `$C755` `LDY #$00` → n, the round's bank `$22` and `$67`. */
  round2: { codes: G('PASGIYAA'), by: 'terpsfan101' },
  round3: { codes: G('ZASGIYAA'), by: 'terpsfan101' },
  round4: { codes: G('LASGIYAA'), by: 'terpsfan101' },
  round5: { codes: G('GASGIYAA'), by: 'terpsfan101' },
  /** Invincible (gedowski): `$CF2F` `$00` → `$80`. */
  invincible: { codes: G('EAXKNYAA'), by: 'gedowski' },
  /** Infinite health (terpsfan101, Galoob's "Protection from most hazards"): `$F92B` `STA $3A` → `LDA`. */
  health: { codes: G('SZXNUPSA'), by: 'terpsfan101' },
  /** Infinite lives (Galoob): `$DD4F` `DEC $3E` → `LDA`. */
  lives: { codes: G('SZKSNIVG'), by: 'Galoob' },
  /** One hit kills (nolberto82): two codes at `$86E5` (bank 12). */
  oneHit: { codes: G('GNVAITEO', 'SNVATTGE'), by: 'nolberto82' },
  /** Gain experience much faster, 20 a blow (Galoob): `$8AC2` (bank 12) `LDA $05` → `LDA #$20`. */
  exp20: { codes: G('OXKAXZSX', 'AXKAUZIA'), by: 'Galoob' },
  /** Guy is much stronger (Galoob): his level-0/1 damage `LDA $88A8,Y` → `LDA #$40; NOP` (bank 12). */
  guyStrong: { codes: G('OZSATVOU', 'AGSAYVEZ', 'XTSEAVEE'), by: 'Galoob' },
  /** Special attack uses no health (terpsfan101): `$8857` (bank 0) `STA $3A` → `LDA`. */
  specialFree: { codes: G('SZSANASA'), by: 'terpsfan101' },
  /** Hit anywhere (nolberto82): `$F867` and `$8952` (bank 8). */
  hitAnywhere: { codes: G('APVYNEAU', 'TASAXOPO'), by: 'nolberto82' },
  /** Have maximum level (VisitntX): `$6B` held at 5. */
  maxLevel: { ram: [[0x6b, 0x05]], by: 'VisitntX' },
};

// --- Our own. ---
/**
 * The special move from level 0 (STATUS §7-§8): `$D339 CMP #$03` (Cody, Guy) and `$D342 CMP #$01`
 * (Haggar) keep forward + B from starting it below those levels; both compares to 0.
 */
SETS.specialAtOnce = { codes: [P(0xd33a, 0x00, 0x03), P(0xd343, 0x00, 0x01)], by: 'ours' };
/**
 * Every blow raises a level (STATUS §7-§8): the two branches past the level-up in bank 12 made to
 * branch to the next instruction — `$8A91 BCC $8AC2` (the experience's hundreds below the threshold's)
 * and `$8AA0 BCC $8AC2` (the hundreds equal, the rest below) — so a blow that gives experience levels
 * up (`$8AA2 INC $6B`) until the character's last level.
 */
SETS.levelPerBlow = { codes: [P(0x8a92, 0x00, 0x2f), P(0x8aa1, 0x00, 0x20)], by: 'ours' };
