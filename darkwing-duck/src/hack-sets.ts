/**
 * The hacks as Game Genie codes and held RAM (STATUS §10-§11): first the known ones (fceux/KNOWN-
 * CODES.md, from GameHacking.org), each decoded here and its patch read in the disassembly, then our
 * own. Every set is tried by src/experiments/hack-try.ts. `$C000-$FFFF` is the fixed bank 7, so a code
 * there takes only where it is meant; one at `$8000-$BFFF` is checked by src/known-codes.ts (its
 * compare byte's banks).
 */
import { decode, type Code } from './game-genie.ts';

const G = (...codes: string[]): Code[] => codes.map(decode);

export interface Set {
  codes?: Code[];
  ram?: [number, number][];
  /** Who found it (a known code's author on GameHacking.org), or ours. */
  by?: string;
}

export const SETS: Record<string, Set> = {
  // --- The known codes (GameHacking.org, fceux/KNOWN-CODES.md), as they are. ---
  // Infinite health (VisitntX): a hit is `$F9EA LDA $05B4 / CMP #$82 / BEQ / LDA #$82 / STA $05B4`
  // (the heart's tiles go one by one, `$05B4`, `$05B8`, `$05B6`, `$05B2`); `STA` → `LDA`: none turns.
  health: { codes: G('SXNYUOSE'), by: 'VisitntX' },
  // Infinite strength (Galoob): `$F9ED CMP #$82` → `RTS`: the hit returns before the heart.
  strength: { codes: G('AVVNSOOG'), by: 'Galoob' },
  // Infinite lives (Galoob): a life lost is `$CB15 DEC $05E6`; → `BIT $05E6`.
  lives: { codes: G('GZOGSUVK'), by: 'Galoob' },
  // Start with 9 lives (Galoob): the new game's `$05E6` is `$C95A`'s `#$73` (`$70` + 3) → `$78`.
  lives9: { codes: G('AYSKXPLN'), by: 'Galoob' },
  // High jump (Letzter_wunsch): `$CBC3` 4 → 6.
  highJump: { codes: G('TEKGULGA'), by: 'Letzter_wunsch' },
  // One hit kill on the bosses (Retrocheats): `$B36D` (bank 1) 16 → 1.
  bossOneHit: { codes: G('PAVUILAP'), by: 'Retrocheats' },
  // More gas picked up (Galoob): `$8904` (bank 6) `#$70` → `#$75`.
  moreGas: { codes: G('IYEAKPAY'), by: 'Galoob' },
  // Walk through walls (Cyperium): `$F248` and `$F2A3`, `JSR` → `LDA`.
  walls: { codes: G('SZKNAZAX', 'SXXYLZAX'), by: 'Cyperium' },
  // Invincibility (VisitntX, held RAM): `$7C` = 1, the blinking after a hit.
  invincibleRam: { ram: [[0x7c, 1]], by: 'VisitntX' },
};
