/**
 * The hacks as Game Genie codes and held RAM (STATUS §10-§11): first the known ones
 * (fceux/KNOWN-CODES.md, from GameHacking.org), each decoded and its patch read in the disassembly,
 * then our own. Every set is tried by src/experiments/hack-try.ts on the run. MMC3: `$C000-$DFFF`
 * is the fixed bank 14, `$E000-$FFFF` bank 15; a code at `$8000-$BFFF` takes where its compare byte
 * is (src/known-codes.ts: every one here is in one bank).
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
  // Infinite lives (Galoob): a life lost is `$9F7B DEC $07E0` (bank 0, after `$9F76 LDA $07E0 / BEQ`:
  // none left is the game over); `DEC` → `LDA`.
  infLives: { codes: G('SZNOUNVK'), by: 'Galoob' },
  // Start with 9 lives (Galoob): the new game's `$CF2A LDA #$02 / STA $07E0` (fixed bank 14), 2 more
  // than the one in play; `#$02` → `#$08`.
  lives9: { codes: G('AAXKUYZE'), by: 'Galoob' },
  // Invincibility (VisitntX): the hit routine (bank 0 `$8144`) goes on only while `$0625` (the blink
  // after a hit) is 0: `$814C BNE $816C` → `BEQ`, so it always takes the "still blinking" way.
  invincible: { codes: G('EYKEGPEI'), by: 'VisitntX' },
  // Freeze time (VisitntX): the clock's digits `$07E5,X` step at `$DA47 DEC $07E5,X` once a second
  // (`$07E5`, the frame count, from `$3B` at `$DA21`); `DEC abs,X` → `CMP abs,X`.
  freezeTime: { codes: G('SIKINXVS'), by: 'VisitntX' },
  // Stage select (nolberto82, also "12345"): the title's `$CE2A LDA #$00 / STA $25`: `$25` = 1 opens the
  // stage select before the game (`$CF5E LDA $25 / BEQ`); `#$00` → `#$01`.
  stageSelect: { codes: G('PAXKUTAA'), by: 'nolberto82' },
  // Infinite power (Letzter_wunsch): the partner's power bar `$07E3` (`$CF` full) is emptied when
  // it is used, `$91F0 LDA #$00 / STA $07E3` (bank 0); `STA` → `LDA`.
  infPower: { codes: G('SXNPZOSE'), by: 'Letzter_wunsch' },
  // Mega jump for every character (Retrocheats): two bytes of the jump in bank 0.
  megaJump: { codes: G('ELXOTSEG', 'SZVOYVOU'), by: 'Retrocheats' },
  // Press Start to complete the part (Abystus): the pause at `$D9F5 LDA #$01 / STA $4D` (fixed bank)
  // → `LDA #$0C / … STA $4C`, the part's "cleared" state.
  startClears: { codes: G('GENIVPPE', 'GKNSEOIK'), by: 'Abystus' },
  // Get extra lives with 30 or more carrots (Retrocheats): Hamton's count (bank 11, STATUS §9) gives a
  // life each time its tally `$053F` reaches 30 (`$BC3D CMP #$1E`, `$BC41 SBC #$1E`); both `#$1E` →
  // `#$01`: a life for every carrot counted while 30 or more are left.
  hamtonEach: { codes: G('PAKLXKTP', 'PAUUVKTP'), by: 'Retrocheats' },
  // Always Plucky / Dizzy / Furrball (Helder): the character cell `$2B` held.
  plucky: { ram: [[0x2b, 1]], by: 'Helder' },
  dizzy: { ram: [[0x2b, 2]], by: 'Helder' },
  furrball: { ram: [[0x2b, 3]], by: 'Helder' },
  // Have heart (Helder): `$07E4` held at 1, the heart that takes a hit instead of a life (`$9E16`).
  heart: { ram: [[0x7e4, 1]], by: 'Helder' },
};

// --- Our own (STATUS §11). ---
/**
 * Carrots that stay: a carrot taken is `$DCB0`: `$F0C1` asks whether the column's carrot is taken
 * (carry set: skip), `$DCB9 JSR $F11B` marks it taken, then the counter `$07E1` goes up (`$DCC7`, up
 * to 99). With the mark skipped (`JSR` → `BIT`, the 3 bytes kept) the carrot is never taken: it stays
 * on the map and counts again while Buster touches it. The compare `$20` at `$DCB9` is the fixed
 * bank's alone.
 */
const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });
SETS.carrotsStay = { codes: [P(0xdcb9, 0x2c, 0x20)], by: 'ours' };
