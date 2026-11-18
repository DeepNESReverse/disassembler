/**
 * The hacks as Game Genie codes (STATUS §8), each set proved on the run here (src/experiments/*-try.ts)
 * and in FCEUX (capture.sh with CAPTURE_GENIE, src/experiments/genie-sync.ts). The cartridge is
 * NROM-128, one bank: every compare byte is the cartridge's own, and each address is read only by the
 * instruction it is meant for (src/experiments/addr-reads.ts).
 *
 * `known`: the codes that were known for the game before (fceux/KNOWN-CODES.md), decoded and checked
 * here; the rest are ours.
 */
import type { Code } from './game-genie.ts';
import { decode } from './game-genie.ts';

export interface Set {
  codes: Code[];
  /** Where a known code was found. */
  known?: string;
}
const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });
const ALMAR = 'Almar’s Guides, Circus Charlie (Japan) Game Genie codes';

export const SETS: Record<string, Set> = {
  // Lives never run out: a life lost is `DEC $60` at `$C29F` -> `LDA $60`.
  lives: { codes: [decode('SXOKYZVG')], known: ALMAR },
  // The bonus never counts down: in play `BIT $03 / BVC $C9BD` at `$C9A6` goes on to the bonus's tick
  // (`$D544`: `$0341-$0343` less 10 every 16 frames) and the time-out (`$CA04`, `INC $0F`); `BVC` ->
  // `BPL` skips both (bit 7 of `$03` is clear in play).
  time: { codes: [decode('AOXKEPAI')], known: ALMAR },
  // No hit kills: the three writes of `$0F` = 1 on a touch — `STA $0F` at `$E900` -> `LDA` (rings,
  // pots, monkeys), `BCS $EE90` at `$EE84` -> `BCS +0` (stage 3's balls), `LDY #$01` at `$F13A` ->
  // `#$00` (stage 4's obstacles). Falls (`$DAA6`, `$F60B`: Y ≥ $C0) still kill.
  immortal: { codes: ['SZETEPSA', 'AEETSVZA', 'AAUNLPPA'].map(decode), known: ALMAR },
  // A higher jump on stages 1, 3 and 4: A's jump takes its first speed from `$DBAA + 2·$64` (`$DA45`);
  // 4 px a frame -> 5: 86-92 px up for 51-54. Stage 2's (`$DBAC`) is left as it is: from the rope
  // it would take Charlie into the status bar.
  jumpHigh: { codes: [P(0xdbaa, 5, 4), P(0xdbae, 5, 4), P(0xdbb0, 5, 4)] },
};
// Start on stage n: a new game copies `$FFF6-$FFF9` into `$60-$63` (`$C578`, its only reader): the
// stage shown `$FFF7` and the stage `$FFF9`, both 1, -> n.
for (let n = 2; n <= 5; n++) SETS[`stage${n}`] = { codes: [P(0xfff7, n, 1), P(0xfff9, n, 1)] };
