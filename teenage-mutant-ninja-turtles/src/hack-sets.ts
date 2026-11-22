/**
 * The hacks as Game Genie codes and held RAM (STATUS §9-§10): first the known ones
 * (fceux/KNOWN-CODES.md, from GameHacking.org), each decoded and its patch read in the disassembly,
 * then our own. Every set is tried by src/experiments/hack-try.ts on the run. MMC1, 16 KB banks:
 * `$C000-$FFFF` is the fixed bank 7; a code at `$8000-$BFFF` takes where its compare byte is
 * (src/known-codes.ts: every 8-letter known code's compare is in one bank but two, noted).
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
  // Don't take most damage (Galoob): a hit takes `$00` from the turtle's health `$0077,Y` (Y = `$67`,
  // the turtle) with `SEC / SBC $00` at `$98DB` (bank 6); `SBC` → `BIT $00`, the health stays.
  noDamage: { codes: G('GXSOUAST'), by: 'Galoob' },
  // Full energy boost from pizza slices (Galoob): a slice's `BCC` at `$969B` (bank 6) skips the
  // `LDA #$80 / STA $0077,Y` (the full health) when the sum stays below it; `BCC +2` → `BCC +0`.
  pizzaFull: { codes: G('AEOOGTZA'), by: 'Galoob' },
  // 20 missiles on pick-up (Galoob): `$973A LDA #$0A / STA $00 / LDA $BF / JSR $977A / STA $BF`
  // (bank 6) adds 10 to the missiles `$BF`; `#$0A` → `#$14`.
  missiles20: { codes: G('GPUOLNZA'), by: 'Galoob' },
  // Double rope on pick-up (Galoob): `$9748 LDA #$03 / STA $00 / LDA $A7` adds 3 to the ropes `$A7`;
  // `#$03` → `#$06`.
  rope2: { codes: G('TAKOPYLA'), by: 'Galoob' },
  // Never lose rope (Galoob): `$A3EE DEC $A7` (bank 6) → `LDA $A7`.
  ropeKeep: { codes: G('SXVXTLVG'), by: 'Galoob' },
  // Pick up 50 weapons at a time (Galoob): `$96F7 LDA #$14 / STA $00 / LDA $00A8,Y` (bank 6) adds 20
  // to the turtle's weapon count `$A8,Y`; `#$14` → `#$32`; 10 weapons: `#$0A`.
  weapons50: { codes: G('ZUNOATGP'), by: 'Galoob' },
  weapons10: { codes: G('ZENOATGO'), by: 'Galoob' },
  // All enemies die in one hit (Abystus): `$99A2 SBC $9BCB,Y / BEQ / BCC` (bank 6), the hit taken
  // from the enemy's health; `BEQ` at `$99A5` → `BPL`: any hit ends it.
  oneHit: { codes: G('AOXPSPEY'), by: 'Abystus' },
  // Enemies and projectiles frozen in place (Mezmorize): `$EF08 BEQ` (fixed bank) → `BNE`.
  frozen: { codes: G('EIEVEYEY'), by: 'Mezmorize' },
  // Infinite time underwater (Ramdemann): the dam's clock: every 30 frames (`$BA` = `$1E`)
  // `$A95A DEC $BB` (bank 4) → `LDA $BB`.
  damTime: { codes: G('SZSXXPVG'), by: 'Ramdemann' },
  // Only one bomb to disarm in the dam (Ramdemann): a data byte at `$BA4B` (bank 4), 1 → `$FF`.
  oneBomb: { codes: G('NYKUUZPE'), by: 'Ramdemann' },
  // Invincible against the dam's killing seaweed (nolberto82): a data byte at `$A755` (bank 4),
  // `$13` → `$0F`.
  seaweed: { codes: G('YASZIYLO'), by: 'nolberto82' },
  // Remove all barricades in area 3 (Ramdemann): `$B85B BEQ +12` → `+28` and `$B867` `BNE` → `BPL`
  // (bank 4; the second's compare is in bank 5 too).
  barricades: { codes: G('GPSUKEGE', 'APVLNAEI'), by: 'Ramdemann' },
  // Shredder does nothing during the final battle (Ramdemann): `$BB7C BNE` (bank 5) → `BEQ`.
  shredder: { codes: G('EYNUKLEI'), by: 'Ramdemann' },
  // The Technodrome always behind the Foot door in area 5 (Ramdemann): `$E749 CMP $55 / BNE` at
  // `$E74B` → `$80` (a 2-byte NOP): any of those sewers becomes room 6 (§7).
  technodrome: { codes: G('EAKVLYEI'), by: 'Ramdemann' },
  // Infinite sub-weapons for all turtles (Ramdemann): `$E07A DEC $A8,X` → `LDA $A8` (a use takes
  // none) and `$FE02 ADC #$01` → `#$00`.
  subWeapons: { codes: G('AAEYUTPA', 'SZNVZAVI'), by: 'Ramdemann' },
};

// --- Our own (STATUS §10). ---
/**
 * Walks faster: in an interior the turtle's speed (`$04E0:$04F0`, px:fraction a frame) is taken
 * from the table at `$A77D` (bank 4, `$A764-$A77C`) by the direction (1 right, 2 left; + 2 rolling):
 * `02.40` right, `FD.C0` left — 2.25 px a frame. The whole parts → 3 and `FC` (3.25 px, ×1.44), or
 * 4 and `FB` (4.25 px, ×1.9). The compare bytes are bank 4's alone at those addresses
 * (src/known-codes.ts banksOf).
 */
const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });
SETS.walk3 = { codes: [P(0xa77f, 0x03, 0x02), P(0xa781, 0xfc, 0xfd)], by: 'ours' };
SETS.walk4 = { codes: [P(0xa77f, 0x04, 0x02), P(0xa781, 0xfb, 0xfd)], by: 'ours' };
