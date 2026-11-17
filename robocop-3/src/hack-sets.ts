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

/**
 * Walking faster (every level he walks: 1, 2, 4, 5 and the rooms behind the doors; level 3 flies,
 * `$D282`): the walk's step is `$D567`, by the level `$03` — 4 `JMP $D60D`, 3 `JMP $D97C`, else
 * `$D577` (`LDA $00 / AND #$02 / BEQ $D5A5`: Left `$D57D`, else Right `$D5A5`) — each 1 px a frame,
 * the camera's 1 px instead past screen x $74 (`$15`), and an `RTS`. The codes make `$D567`
 * `JSR $07F3 / RTS`, and a routine held in the console's RAM (`$0770-$07FF` is never read or written
 * after the title, src/experiments/free-ram.ts) takes that step 2 or 3 times: the game's own step each
 * time, with its wall test (`$9E`), its screen's edges and its camera.
 */
export const WALK_STEP = 0x07e0;
// LDA $03 / CMP #$04 / BNE +3 / JMP $D60D / CMP #$03 / BNE +3 / JMP $D97C / JMP $D577
const STEP = [0xa5, 0x03, 0xc9, 0x04, 0xd0, 0x03, 0x4c, 0x0d, 0xd6, 0xc9, 0x03, 0xd0, 0x03, 0x4c, 0x7c, 0xd9, 0x4c, 0x77, 0xd5];
const twice = [0x20, 0xe0, 0x07, 0x4c, 0xe0, 0x07]; // $07F3: JSR $07E0 / JMP $07E0
const thrice = [0x20, 0xe0, 0x07, 0x20, 0xe0, 0x07, 0x4c, 0xe0, 0x07];
const hook = [P(0xd567, 0x20, 0xa5), P(0xd568, 0xf3, 0x03), P(0xd569, 0x07, 0xc9), P(0xd56a, 0x60, 0x04)];
const held = (bytes: number[]): [number, number][] => [...STEP, ...bytes].map((v, i) => [WALK_STEP + i, v]);
SETS.walkFast = { codes: hook, ram: held(twice) };
SETS.walkFaster = { codes: hook, ram: held(thrice) };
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
