/**
 * The hacks as Game Genie codes and held RAM (STATUS §9-§10): first the known ones (fceux/KNOWN-
 * CODES.md, from GameHacking.org), each decoded and its patch read in the disassembly, then our own.
 * Every set is tried by src/experiments/known-try.ts. `$C000-$FFFF` is the fixed bank 7 (MMC1, 16 KB
 * mode), so a code there takes only where it is meant; one at `$8000-$BFFF` has a compare byte that only
 * one bank holds there (src/known-codes.ts).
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
  // --- The known codes (GameHacking.org, fceux/KNOWN-CODES.md). ---
  // Infinite energy (rimsky82): bank 4's hit `$B094 STA $03D0,X` (`9D D0 03`, the blow record's byte 5)
  // → `STA $03D1,X`: it lands in the next slot's cell; Billy's `$03B4` stays $40 (known-try 48 1000 1900 --pads 900:0:
  // the game's falls to $28).
  energy: { codes: G('OSOLIAEI'), by: 'rimsky82' },
  // Infinite lives (rimsky82): `$E6D1 DEC $43` → `LDA $43` (known-try 52 … --poke 3b4:2: the game's
  // lives 2 → 1, the code's stay 2).
  lives: { codes: G('SXSTPTVG'), by: 'rimsky82' },
  // Infinite time (rimsky82): `$F340 STA $0505` → `LDA` (the clock stays 199).
  time: { codes: G('SZKYAUSE'), by: 'rimsky82' },
  // Gain hearts very quickly (Tony Hedstrom): `$FBC2 INC $42` → `DEC $42`: the hundreds wrap below 0
  // and pass the `CMP #$0A` at once (3 hearts by frame 1 400, 5 by 2 200 on the run's pads).
  heartsQuick: { codes: G('VKKYXLVT'), by: 'Tony Hedstrom' },
  // A heart every scoring hit (drgonzo7): `$FBDE JMP $FBD7` → `JMP $FBC0` (6 hearts by frame 1 800).
  heartEachHit: { codes: G('EKINNL'), by: 'drgonzo7' },
  // Invincible (MasterGrand): bank 4's `$AE0A BCC +2` → `BCC +0` (energy stays $40, no knock-back on the same pads).
  invincible: { codes: G('AAEXUTZA'), by: 'MasterGrand' },
  // Higher jump (Retrocheats): bank 6's `$BDE7`/`$BDF2` 8 → $0E (two bytes of the jump's tables).
  higherJump: { codes: G('TEVLNSAE', 'TENLXSAE'), by: 'Retrocheats' },
  // --- Our own. ---
  // Start at mission 2, 3 or 4 (after gedowski's Stage Select, whose two letters must be the same:
  // `$E7AC` is `LDA #n` before `STA $3D` and `STA $3E`, so the section is n too, and `$F46B` is the
  // `LDY #n` that restores the player's state from `$3D + n` on). Here `$E7AC` = the mission and
  // `$F46B` = 1: the mission is kept, the section restored (0). known-try / STATUS §10.
  mission2: { codes: G('PEXVGYAA', 'PAVNLGAA'), by: 'ours, after gedowski' },
  mission3: { codes: G('ZEXVGYAA', 'PAVNLGAA'), by: 'ours, after gedowski' },
  mission4: { codes: G('LEXVGYAA', 'PAVNLGAA'), by: 'ours, after gedowski' },
  // Seven hearts, every move (after Phil The Hammer's 0040:07, which is 8: past the game's top, 6).
  hearts7: { ram: [[0x40, 6]], by: 'ours, after Phil The Hammer' },
};
