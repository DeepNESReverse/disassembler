/**
 * The hacks as Game Genie codes and held RAM (STATUS §10-§11): first the known ones
 * (fceux/KNOWN-CODES.md, from GameHacking.org), each decoded (src/known-codes.ts) and its patch read
 * in the disassembly, then our own. Every set is tried by src/experiments/hack-try.ts on the run.
 * MMC3 in mode 0: `$C000-$DFFF` is the fixed bank 14, `$E000-$FFFF` bank 15.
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
  // The special moves' uses on pickup (Galoob): `$DD84 LDA $DFD3,Y / STA $0705` takes the uses of
  // move n from `$DFD4-$DFD7` (7, 9, 7, 7); each code changes one byte (compare 07 or 09, fixed bank).
  tornado0: { codes: G('AESIKYYA'), by: 'Galoob' },
  tornado9: { codes: G('PESIKYYE'), by: 'Galoob' },
  spin180x0: { codes: G('AESISNPA'), by: 'Galoob' },
  spin360x0: { codes: G('AESIVYYA'), by: 'Galoob' },
  spin360x9: { codes: G('PESIVYYE'), by: 'Galoob' },
  sky0: { codes: G('AESINYYA'), by: 'Galoob' },
  sky9: { codes: G('PESINYYE'), by: 'Galoob' },
  // Infinite special attacks (Galoob): a use is `$CAD8 DEC $0705`; `DEC` → `LDA`.
  infSpecial: { codes: G('SXSKEXVK'), by: 'Galoob' },
  // 3 jade orbs on pickup (Letzter_wunsch): the orb's `$CB89 LDA #$01` (added to `$0704`) → `#$03`.
  orbs3: { codes: G('LEEKXLPA'), by: 'Letzter_wunsch' },
  // Less / max energy from the bowl (Galoob): the bowl's `$CA61 LDA #$02` (added to `$0702`) → 1 / 6.
  bowl1: { codes: G('PAVGXZZA'), by: 'Galoob' },
  bowl6: { codes: G('TAVGXZZA'), by: 'Galoob' },
  // Infinite health (electric_jimi): life is stored at `$CA82 STA $0702` (the bowl's add and a hit's
  // take both go through it); `STA` → `LDX`: life never changes.
  infHealth: { codes: G('VXEGXXSE'), by: 'electric_jimi' },
  // Invincibility (VisitntX): the hit routine `$DBD3`: `LDA $AA / AND #$10 / BEQ $DBDA` (go on
  // unless bit 4); `BEQ` → `BNE`: a hit goes on only while bit 4 is set.
  invincible: { codes: G('ESSINLEY'), by: 'VisitntX' },
  // Jump in midair (nolberto82): `$E595 BMI $E59B` (bank 15) → `BMI $E597`: both ways lead on to
  // the jump.
  midairJump: { codes: G('AEOTTIGA'), by: 'nolberto82' },
  // Hit anywhere (nolberto82): bank 6's hit test `$82C8 CMP $09 / BCC` → `JMP $82E1`, past the
  // distance check.
  hitAnywhere: { codes: G('GKKEAZSK', 'OVKEPXPA', 'XEKEZZEP'), by: 'nolberto82' },
  // Take less damage (Horacioatlanta), six letters: `$DC78 STA $0660` → `ADC #$60`.
  lessDamage: { codes: G('PTYSEK'), by: 'Horacioatlanta' },
  // Six letters at `$BF32` and `$84AB` in whatever bank is there (no compare): tried as they are.
  fakeEnergy: { codes: G('STLLXN'), by: 'BigBossman' },
  manyLives: { codes: G('YUZELK'), by: 'Brian Johnson' },
  // RAM codes (held cells).
  noBossLife: { ram: [[0x39, 0]], by: 'Rune' },
  ramInvincible: { ram: [[0x660, 0]], by: 'CRACKdown' },
  ramSpecials: { ram: [[0x705, 9]], by: 'VisitntX' },
  ramLife: { ram: [[0x702, 6]], by: 'VisitntX' },
  ramMidair: { ram: [[0xaa, 0]], by: 'CRACKdown' },
};

// --- Our own (STATUS §11). ---
const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });
/**
 * Stage select: a new game sets the area from `$D003 LDX #$00`, `$D011 INX`, `$D042 STX $C5`; the
 * operand `$D004` (compare `$00`, the fixed bank's) = the first area of a stage − 1 starts the game
 * there: stage 2 `$0A`, 3 `$0E`, 4 `$11`, 5 `$18` (the stages of `$9B5D`).
 */
SETS.stage2 = { codes: [P(0xd004, 0x09, 0x00)], by: 'ours' };
SETS.stage3 = { codes: [P(0xd004, 0x0d, 0x00)], by: 'ours' };
SETS.stage4 = { codes: [P(0xd004, 0x10, 0x00)], by: 'ours' };
SETS.stage5 = { codes: [P(0xd004, 0x17, 0x00)], by: 'ours' };
/**
 * Every frog gives the Sky Attack: a kicked frog's drop is `$B85A LDA $B880,Y` (bank 9, the table by
 * frog and random `$33`); `B9 80 B8` → `A9 44 EA` (`LDA #$44`, `NOP`): the drop is always kind `$44`,
 * the Sky Attack, 7 uses. Each compare byte is bank 9's alone at its address.
 */
SETS.frogSky = { codes: [P(0xb85a, 0xa9, 0xb9), P(0xb85b, 0x44, 0x80), P(0xb85c, 0xea, 0xb8)], by: 'ours' };
/** The same with kind `$43`, the 360° Spin Kick. */
SETS.frogSpin = { codes: [P(0xb85a, 0xa9, 0xb9), P(0xb85b, 0x43, 0x80), P(0xb85c, 0xea, 0xb8)], by: 'ours' };
