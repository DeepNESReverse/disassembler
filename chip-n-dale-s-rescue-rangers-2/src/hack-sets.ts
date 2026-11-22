/**
 * The hacks as Game Genie codes (STATUS §10-§11): first the known ones (fceux/KNOWN-CODES.md, from
 * GameHacking.org), each decoded here and its patch read in the disassembly, then our own. Every set
 * is tried by src/experiments/hack-try.ts; `$C000-$FFFF` is the fixed bank 7, so a code there takes
 * only where it is meant; a code at `$8000-$BFFF` has its compare byte in one bank only (bank 2 for
 * all of these, src/known-codes.ts) and is checked over the whole run by
 * src/experiments/addr-reads.ts.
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
  // Infinite hearts (Galoob): a hit is `LDA $03D4,X / BEQ / DEC $03D4,X` at `$B09E` of bank 2 (the
  // slot's hit points, Chip's slot 0); `DEC` → `LDA $03D4,Y`, the count stays.
  energy: { codes: G('OUXLLEVS'), by: 'Galoob' },
  // The same byte made `CMP $03D4,X` (VisitntX) and `LDA $03D4,X` (Letzter_wunsch).
  energyCmp: { codes: G('SSXLLEVS'), by: 'VisitntX' },
  energyLda: { codes: G('SUXLLEVS'), by: 'Letzter_wunsch' },
  // Infinite lives (Fender_178): a life lost is `DEC $A7,X` at `$AEC4` of bank 2; → `LAX $A7,Y`.
  lives: { codes: G('NXKZKTVI'), by: 'Fender_178' },
  // Infinite lives on all stages (Ramdemann): `$AEC4`, `$B0A8` (bank 2) and `$D5C1`.
  livesAll: { codes: G('SXKZKTVI', 'SXXUAAVI', 'OUKIPSOO'), by: 'Ramdemann' },
  // Invincibility (Ugetab): `$A89F LDA $03C8,Y / BEQ $A8C6` (bank 2), a hit's damage; `BEQ` → `BNE`.
  invincible: { codes: G('ESXZXAEY'), by: 'Ugetab' },
  // Jump twice as high (Cyperium): the fall `LDA $035C,X / ADC #$06 / STA $035C,X` at `$B06D` of
  // bank 2 (the y speed); 6 → 3, half the pull.
  highJump: { codes: G('LANLPATA'), by: 'Cyperium' },
  // Jump in mid-air (Cyperium, the alt): three bytes of `$B080-$B086` (bank 2).
  airJump: { codes: G('GUELAEEK', 'PEELZAAZ', 'PEELTAPO'), by: 'Cyperium' },
  // Hover while A is held (Cyperium): `$AB96` of bank 2.
  hover: { codes: G('AEOZVUYZ'), by: 'Cyperium' },
  // Walk through walls (Mezmorize): the test `$C83A LDA $0308,X / BNE $C8AA` → `BEQ`.
  walls: { codes: G('EYUKSAEI'), by: 'Mezmorize' },
  // One-hit kill (Letzter_wunsch): a hit takes `$03C8,Y` from `$03D4,X` (`$EE4B-$EE51`); the codes
  // make it `NOP / LDA #$00`: every hit leaves 0.
  oneHit: { codes: G('XTKVVVON', 'OZKVNVEK', 'AASTETLA'), by: 'Letzter_wunsch' },
  // Beat a level automatically (nolberto82): `$D2E2` and `$F5EE`.
  beatLevel: { codes: G('ENVIZZAL', 'LEVNTITA'), by: 'nolberto82' },
};

// --- Our own (STATUS §11). ---
/**
 * Start on any stage: a new game sets the branch bits `$E4`, the scene `$71` and the stage `$72` with
 * `$F580 LDA #$00 / STA $E4 / STA $71 / STA $72`; the value at `$F581` (compare `$00`) is the stage
 * (src/experiments/stage-start.ts: each of 1-8 loads its stage's first area).
 */
for (let n = 1; n <= 8; n++) SETS[`stage${n + 1}`] = { codes: [P(0xf581, n, 0x00)], by: 'ours' };
