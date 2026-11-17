/**
 * The hacks as Game Genie codes and held RAM cells (STATUS §12), each set proved by
 * src/experiments/hack-try.ts on the run and in FCEUX (capture.sh with CAPTURE_GENIE). Every code's
 * compare byte is its bank's alone among the banks the run puts at its address
 * (src/experiments/compare-banks.ts, addr-reads.ts); `$C000-$FFFF` is the fixed bank (14/15).
 */
import type { Code } from './game-genie.ts';

const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });
export interface Set {
  codes?: Code[];
  ram?: [number, number][];
}
export const SETS: Record<string, Set> = {
  // Immortal: the blow on a body part (`$F15B`: `$06A0,X` less `$E2`, at 0 stays 0; all four at 0
  // is the end, `$3D` = 2) stores nothing — `STA $06A0,X` at `$F1A1` -> `LDA $06A0,X`.
  immortal: { codes: [P(0xf1a1, 0xbd, 0x9d)] },
  // Fuel never runs out (level 3's flight): A held burns `$0641`, and at 0 `DEC $0640` at `$D7A8`
  // (3 at a level's start, `$C356`; FUEL sets it back to 3) -> `LDA $0640`.
  fuel: { codes: [P(0xd7a8, 0xad, 0xce)] },
  // Both weapons at their best from each level's start: `LDA #$00 / STA $1C / STA $1D / STA $0659`
  // at `$C098` -> `LDA #$02` (fire power and missiles, as two gold and two blue W), and `STA $0659`
  // (the weapon in hand) -> `BIT $0659`, so it is not set to 2.
  weapons: { codes: [P(0xc099, 0x02, 0x00), P(0xc09e, 0x2c, 0x8d)] },
  // The weapons never run down: a shot (`$DD2C`) takes one from the rounds of the level in hand
  // (`DEC $065E,X` for the gun, X = `$1C`; `DEC $0661,X` for missiles, X = `$1D`) and at 0 a level
  // off — `DEC $1C` at `$DD3C`, `DEC $1D` at `$DD4A` and `$DD19` -> `BIT`.
  ammo: { codes: [P(0xdd19, 0x24, 0xc6), P(0xdd3c, 0x24, 0xc6), P(0xdd4a, 0x24, 0xc6)] },
};
// A higher jump: its first speed up, `LDA #$FB / STA $0368` at `$D4F3` (`$91` += `$0368` a frame,
// `$0368` one nearer `$035B` every `$038F` = 4 frames): 65 px; #$FA 90, #$F9 119, #$F8 152.
for (const [name, v] of [
  ['jumpHigh', 0xfa],
  ['jumpHigher', 0xf9],
  ['jumpHighest', 0xf8],
] as const)
  SETS[name] = { codes: [P(0xd4f4, v, 0xfb)] };
// Start on level n: the title's new game `LDA #$00 / STA $06A5 / STA $03 / STA $06CA` at `$8592`
// (bank 5); the level's start takes `$03` from `$06CA` (`$C0A4`). The #$00 at `$8593` is read in
// banks 0, 2 and 6 as well (addr-reads.ts), so `STA $03` at `$8597` -> `LDA #n-1` (`$8597`/`$8598`
// are bank 10's alone), and `STA $06CA` stores it.
for (let n = 2; n <= 5; n++)
  SETS[`level${n}`] = {
    codes: n === 4 ? [P(0x8597, 0xa9, 0x85)] : [P(0x8597, 0xa9, 0x85), P(0x8598, n - 1, 0x03)],
  };
