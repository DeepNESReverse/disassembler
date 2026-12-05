/**
 * The hacks as Game Genie codes and held RAM cells (STATUS §10-§11): first the known ones
 * (fceux/KNOWN-CODES.md, from GameHacking.org), each decoded here and its patch read in the
 * disassembly, then our own. Every set is tried by src/experiments/hack-try.ts on the run. All the
 * known codes patch the fixed bank (`$C000-$FFFF`, PRG bank 7: src/known-codes.ts), so each takes only
 * where it is meant.
 */
import { decode, type Code } from './game-genie.ts';

const G = (...codes: string[]): Code[] => codes.map(decode);
export const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });

export interface Set {
  codes?: Code[];
  ram?: [number, number][];
  /** Who found it (a known code's author on GameHacking.org), or ours. */
  by?: string;
}

export const SETS: Record<string, Set> = {
  // --- The known codes (GameHacking.org, fceux/KNOWN-CODES.md), as they are. ---
  // Infinite energy (VisitntX): a hit takes 8 off the energy `$CF` (`$F215-$F21E`, `$10` a dot);
  // `$F21E STA $CF` → `LDA $CF`.
  energy: { codes: G('SZONTZSA'), by: 'VisitntX' },
  // Take less / very little / more damage (Galoob): the hit's `SBC #$08` at `$F218` → 4 / 2 / 16.
  dmgLess: { codes: G('GAONPXAA'), by: 'Galoob' },
  dmgLittle: { codes: G('ZAONPXAA'), by: 'Galoob' },
  dmgMore: { codes: G('APONPXAA'), by: 'Galoob' },
  // Infinite lives (VisitntX / Galoob): a life lost is `DEC $CE` at `$C422` → `CMP $CE` / `BIT $CE`.
  lives: { codes: G('SGXGZGVG'), by: 'VisitntX' },
  livesG: { codes: G('GZXGZGVG'), by: 'Galoob' },
  // Start with 1 / 6 / 9 lives (Galoob): the new game's `LDA #$02` → `$CE` at `$C107`.
  lives1: { codes: G('AAEKAPZA'), by: 'Galoob' },
  lives6: { codes: G('IAEKAPZA'), by: 'Galoob' },
  lives9: { codes: G('AAEKAPZE'), by: 'Galoob' },
  // Start with a lot less / full energy (Galoob): the new game's `LDA #$30` → `$D0` at `$C0F8`.
  energyLess: { codes: G('AONKPAAL'), by: 'Galoob' },
  energyFull: { codes: G('ASNKPAAL'), by: 'Galoob' },
  // Invincibility (VisitntX): the blink timer `$AF` (`$E894 LDA $AF / BEQ`) → `BNE`.
  invincible: { codes: G('ESOTVAEY'), by: 'VisitntX' },
  // Moon jump (Cyperium): `$EBA6 DEC $A0` → `LDA $A0`.
  moonJump: { codes: G('SXXTVLVG'), by: 'Cyperium' },
  // Jump through roof (Cyperium): `$EB98`.
  roof: { codes: G('AEOVELLA'), by: 'Cyperium' },
  // Jump in midair (nolberto82): four codes at `$E1E9-$E1EE`.
  airJump: { codes: G('PXVVPOVP', 'ZKVVGOGK', 'ENVVIPNP', 'XOVVTPXT'), by: 'nolberto82' },
  // Walk on endless pits (Cyperium): `$EC0E`, `$EC11`.
  pits: { codes: G('APOTOGZK', 'SZEVVGVA'), by: 'Cyperium' },
  // Walk through walls (Cyperium): `$E9C7`, `$EA22` `LDA` → `BNE`.
  walls: { codes: G('ESKTNPSZ', 'EIXTXZSZ'), by: 'Cyperium' },
  // $5,000 / $9,000 from small diamonds (Galoob): `$D3C9`.
  cash5: { codes: G('IEKSPLPA'), by: 'Galoob' },
  cash9: { codes: G('PEKSPLPE'), by: 'Galoob' },
  // Have lots of money (Galoob): `$D229`.
  money: { codes: G('PAXSPZAA'), by: 'Galoob' },
  // Skip intro screens (nolberto82): `$C086`, `$D60F`.
  skipIntro: { codes: G('AEEGTEVP', 'OZESYTEN'), by: 'nolberto82' },
  // Held RAM (Ugetab, Rune): all of Gyro's upgrades `$D1`; the energy `$CF` and its most `$D0`.
  equipment: { ram: [[0xd1, 0x0b]], by: 'Ugetab' },
  maxLife: { ram: [[0xd0, 0x48], [0xcf, 0x48]], by: 'Ugetab' },
};

// --- Our own (STATUS §11). ---
/**
 * Start with all the map pieces: the new game's `$C0FC LDA #$40 / STA $CB` (the piece the game starts
 * with, bit 6) → `#$7F` (bits 0-6: the seven pieces, STATUS §8).
 */
SETS.allPieces = { codes: [P(0xc0fd, 0x7f, 0x40)], by: 'ours' };
/**
 * The hidden treasures show at once: handler `$8941` sub-type 2 waits for a strike
 * (`$895A LDA $048E,X / BNE $8960 / RTS`); `$895F RTS` → `NOP`, so the sparkle and the treasure come
 * as soon as the spot is placed (bank 6; no other bank holds `$60` at `$895F`).
 */
SETS.showHidden = { codes: [P(0x895f, 0xea, 0x60)], by: 'ours' };
/**
 * The developers' debug mode: `$D8` held at 1. No code of the cartridge writes `$D8` (every
 * `STA/STX/STY/INC $D8` searched for), but the game reads it in three places: `$F211` (a hit takes
 * nothing), `$C298-$C2C7` (pad 2's A / B: the next / the level before, the level restarted at `$C11E`),
 * `$C059-$C073` (pad 1's Select freezes the game until pressed again, `$D9`).
 */
SETS.debug = { ram: [[0xd8, 0x01]], by: 'ours' };
// Held RAM of the known codes (GameHacking.org), measured in STATUS §10.
SETS.invRam = { ram: [[0xaf, 0x02]], by: 'VisitntX' };
SETS.livesRam = { ram: [[0xce, 0x09]], by: 'Ugetab, Rune' };
SETS.healthRam = { ram: [[0xcf, 0x30]], by: 'Rune' };
SETS.items = { ram: [[0xd2, 0x03], [0xd3, 0x08], [0xd4, 0x09], [0xd5, 0x0a]], by: 'Ugetab' };
SETS.landMoney = { ram: [[0x306, 0x09]], by: 'Ugetab' };
