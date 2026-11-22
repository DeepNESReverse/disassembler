/**
 * The hacks as Game Genie codes (STATUS §10-§11): first the known ones (fceux/KNOWN-CODES.md, from
 * GameHacking.org), each decoded here and its patch read in the disassembly, then our own. Every set
 * is tried by src/experiments/hack-try.ts on the run. `$C000-$FFFF` is the fixed bank 7, so a code
 * there takes only where it is meant; a code at `$8000-$BFFF` is checked over the whole run by
 * src/experiments/addr-reads.ts (its compare byte must be its own bank's alone at that address).
 */
import { decode, type Code } from './game-genie.ts';

const G = (...codes: string[]): Code[] => codes.map(decode);
const decodeAll = (...codes: string[]): Code[] => codes.map(decode);
export const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });

export interface Set {
  codes?: Code[];
  ram?: [number, number][];
  /** Who found it (a known code's author on GameHacking.org), or ours. */
  by?: string;
}

export const SETS: Record<string, Set> = {
  // --- The known codes (GameHacking.org, fceux/KNOWN-CODES.md), as they are. ---
  // Infinite hit points (Galoob): the hit routine `$EB6A` (finds the first HP dot of the status
  // sprites `$0340 + 4 k` still full and marks it lost, `$EB7E STA $033E,Y`) → `RTS`.
  hp: { codes: G('ATVVXLEZ'), by: 'Galoob' },
  // Infinite lives (Galoob): a life lost is `DEC $0361` at `$DCB0` → `LDA $0361`.
  lives: { codes: G('SXUIEKVK'), by: 'Galoob' },
  // Start with 9 lives (Galoob): the new game's count `$DB0A LDA #$02` → `#$08`.
  lives9: { codes: G('AAESULZE'), by: 'Galoob' },
  // Move 2× / 4× faster (nolberto82): the walk's step `$E49F` 1 → 2 or 4.
  fast2: { codes: G('ZEOVYGPA'), by: 'nolberto82' },
  fast4: { codes: G('GEOVYGPA'), by: 'nolberto82' },
  // One hit kills bosses (nolberto82): `$F6DD DEC $B1 / BEQ $F702` (the boss's hits) → `BVC`, always.
  bossOneHit: { codes: G('ASSNYTEY'), by: 'nolberto82' },
  // Invincibility (VisitntX): `$E35A` and bank 5's `$800C`.
  invincible: { codes: G('EISVZLEY', 'EIEEGAEY'), by: 'VisitntX' },
  // Invulnerable to spikes (Mezmorize): `$DC00` `BNE` → `BEQ`.
  spikes: { codes: G('EYEIEGEI'), by: 'Mezmorize' },
  // Walk through walls (Dybbles): `$D4A3` and `$D4B8` → `RTS`.
  walls: { codes: G('AVXILKAL', 'AVUSAKAL'), by: 'Dybbles' },
  // Slow motion (Mezmorize): the NMI's task counters `$C0BD` `BNE` → `BEQ`.
  slow: { codes: G('ENUKIAEI'), by: 'Mezmorize' },
  // Jump in midair (nolberto82): five codes.
  airJump: { codes: G('EUOTYULU', 'UVXVALVT', 'AOUVILEY', 'NAETLKLL', 'GXOTPTEY'), by: 'nolberto82' },
  // First mirror in Transylvania takes you to the key to the mines (Mezmorize): bank 6 `$9073`.
  mirror: { codes: G('EINPLAEY'), by: 'Mezmorize' },
  // Taking damage does not knock you back (Mezmorize): `$EB3C` `BNE` → `BEQ`.
  noKnock: { codes: G('EYUVKLEI'), by: 'Mezmorize' },
  // More enemies (Mezmorize): `$B0F1` (banks 2 and 6 hold its compare byte).
  moreEnemies: { codes: G('ESNLPAEY'), by: 'Mezmorize' },
};

// --- Our own (STATUS §11). ---
/**
 * Higher jumps: a jump starts with the speed `$07B0/$07C0` ← `$0790/$07A0` (`$E3F2-$E3FB`), which
 * Scrooge's start sets to 4.BB px a frame once (`$D813 LDA #$BB / STA $0790`, `$D818 LDA #$04 / STA
 * $07A0`). The whole part 4 → 5 or 6.
 */
SETS.jump5 = { codes: [P(0xd819, 0x05, 0x04)], by: 'ours' };
SETS.jump6 = { codes: [P(0xd819, 0x06, 0x04)], by: 'ours' };
// Freeze timer (Galoob): the second's step `$E2B5 LDA $0151,X / $E2B8 SBC $00` → `SBC #$00`.
SETS.freezeTime = { codes: decodeAll('OVUVAZSV'), by: 'Galoob' };
