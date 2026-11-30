/**
 * The hacks as Game Genie codes and held RAM (STATUS §8): first the known ones (fceux/KNOWN-CODES.md,
 * from Almar's Guides, uncredited there), each decoded and its patch read in the disassembly, then
 * our own. Mapper 11 switches all of $8000-$FFFF; every compare below is bank 0's byte and is read in
 * bank 0 only over the whole run (src/experiments/gg-compare-proof.ts).
 */
import { encode, decode, type Code } from './game-genie.ts';

const G = (...codes: string[]): Code[] => codes.map(decode);

export interface Set {
  codes?: Code[];
  ram?: [number, number][];
  /** Who found it, or ours. */
  by?: string;
}

/** The area each world (and the end, the unused room) is named by at `$9A23` (level-select-try.ts). */
export const WORLD_OPERANDS: [string, number][] = [
  ['World 1', 1],
  ['World 2', 3],
  ['World 3', 5],
  ['World 4', 7],
  ['World 5', 8],
  ['World 6', 10],
  ['World 7', 11],
  ['World 8', 13],
  ['World 9', 14],
  ['World 10', 16],
  ['World 11', 17],
  ['World 12', 19],
  ['The end', 21],
  ['The unused room', 23],
];

export const SETS: Record<string, Set> = {
  // --- The known codes (fceux/KNOWN-CODES.md). ---
  // Level skip: `$FC49 BEQ` after `JSR $FBF0` (the B + Select test) → `BNE`.
  levelSkip: { codes: G('EIKNOGEY'), by: 'Almar’s Guides' },
  // Infinite health: a hit's damage `SBC $11` at `$E16A` (in `$E166 LDA $0510,X … STA $0510,X`) gone.
  health: { codes: G('AAVVZPST'), by: 'Almar’s Guides' },
  // With it, `$E169` reads `CPX #$00 / BEQ $E173 / NOP / LDA #$00`: the hero (slot 0) is not touched,
  // every other object hit is put to 0.
  oneHitKill: { codes: G('ETVVPOAL', 'EYVVLPPP', 'TAVVGPEL', 'XTVVIPZE'), by: 'Almar’s Guides' },
  // Jump in midair: `$F441 LDA $62` → `LDA #$82`, then `STA $0500,X`.
  midairJump: { codes: G('OZKYPGSX', 'XAKYZGZT'), by: 'Almar’s Guides' },
  // The hero's health (slot 0's `$0510`) held full.
  healthRam: { ram: [[0x510, 0x1f]], by: 'Almar’s Guides' },
  // The lives `$0176` held at 9.
  livesRam: { ram: [[0x176, 0x09]], by: 'Almar’s Guides' },
  // --- Ours. ---
  // Start in any world: the area operand at `$9A23` (bank 0, `01`), read once as a game starts.
};
for (const [name, area] of WORLD_OPERANDS) {
  SETS[`start-${name}`] = { codes: [{ address: 0x9a23, value: area, compare: 0x01 }], by: 'ours' };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [k, s] of Object.entries(SETS)) console.log(k.padEnd(22), (s.codes ?? []).map(encode).join(' '), (s.ram ?? []).map(([a, v]) => `${a.toString(16)}:${v.toString(16)}`).join(' '));
}
