/**
 * The hacks as Game Genie codes and held RAM cells (STATUS §8): first the known ones
 * (fceux/KNOWN-CODES.md, from GameHacking.org), each decoded here and its compare byte checked against
 * the cartridge (src/known-codes.ts: every one is in its bank), then our own. Every set is measured by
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
  /** Invincibility (MasterGrand): `$8028` (bank 4) `$FF` → `$01`. */
  invincible: { codes: G('PAXEAENY'), by: 'MasterGrand' },
  /** Billy and Jimmy start with 255 energy (drgonzo7): the start table's `$54` at `$9C82` (bank 12). */
  health255: { codes: G('NNEPXGGS'), by: 'drgonzo7' },
  /** Billy, Jimmy and Chin start with 99 weapon uses (gedowski): `$9C94` (bank 12) 5 → 99. */
  weapons99: { codes: G('LVOPKGIA'), by: 'gedowski' },
  /** Infinite special weapons for all (Galoob): `$B405` (bank 4) and `$B329` (bank 5). */
  specials: { codes: G('AAELIGPA', 'GZXUPUVS'), by: 'Galoob' },
  /** Enemies die by themselves (nolberto82): three codes in bank 9. */
  enemiesDie: { codes: G('OXKZVIEU', 'SXNLOPSP', 'VXKZNIGA'), by: 'nolberto82' },
  /** Every character to pick from the start (Retrocheats): seven codes, bank 13 and `$F1C9`. */
  allCharacters: { codes: G('OXULXGES', 'SNULUKYE', 'SEULKKSX', 'OXULNKPE', 'EEUUEKAZ', 'SSUUXGXI', 'AEKNPPIA'), by: 'Retrocheats' },
  /** The developers' debug keys (nolberto82): `$F6E8 BPL` taken past both checks (`$F6E9` `$64` → `$07`). */
  debug: { codes: G('YEVNPTGT'), by: 'nolberto82' },
  /** Start on China, Japan, Italy, Egypt (hybrid): the mission at `$F690`, the first area at `$E328`. */
  china: { codes: G('PEOYATAA', 'LAXVALAA'), by: 'hybrid' },
  japan: { codes: G('ZEOYATAA', 'IAXVALAA'), by: 'hybrid' },
  italy: { codes: G('LEOYATAA', 'AAXVALAE'), by: 'hybrid' },
  egypt: { codes: G('GEOYATAA', 'ZAXVALAE'), by: 'hybrid' },
};

// --- Our own. ---
/**
 * Start in any area (STATUS §8): the game's start puts the first area in `$F3` with `$E327 LDA #$00`
 * (`$E266`/`$E268` clear `$F3` and the mission `$F4` before); `$E328` = the area starts there. hybrid's
 * four codes do this for China, Japan, Italy and Egypt's first areas (3, 5, 8, 10), with a second code
 * on `$F690` — the area-0 entry of a table by area read at `$F61B` (`$B5`, GameHacking.org's "Stage On
 * Map Modifier") —; the mission cell `$F4` stays 0 with them (hack-try.ts). Ours: the other areas, the
 * bosses' rooms among them (Chin's, area 4; Ranzou's, 7; the throne room, 14), one code each.
 */
export const MISSION_OF = [0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 4, 4];
for (const area of [1, 2, 4, 6, 7, 9, 11, 12, 13, 14]) SETS[`area${area}`] = { codes: [P(0xe328, area, 0x00)], by: 'ours' };
/**
 * Chin's iron claw never runs out: the weapon counts are `$06DF + character` (0 Billy, 1 Jimmy, 2 Ranzou,
 * 3 Chin: the run's Chin spends `$06E2`, STATUS §7); GameHacking.org's "Infinite Iron Claws For Chen"
 * holds `$06E3`, one past it.
 */
SETS.clawForever = { ram: [[0x06e2, 0x05]], by: 'ours' };
