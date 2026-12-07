/**
 * Level 3's end (Technopolis): walk Up into the door at map columns 229-230 (x 1832-1847), past two
 * pits on the way.
 *
 * - The records (`experiments/end-all-records.ts 3`; one 4-byte record per map column, `$B3D6,X×2`):
 *   columns 229-230 hold `0F 93 84 8A` / `0F 13 84 8A`, kind `$0F`, handler `$E516` (the kind table
 *   `$E279`), trigger mask `$E2EF+$0F` = `$01`: run when the hero enters the column (`$0508`, trigger 1
 *   — not while he is in the air, `$05EB` ≠ 0 makes it trigger 8, `$E1B8`). `$E5C9` wants Up held
 *   (`$038D|$038E & $08`) and the feet row `$05E1 >> 3` within 1 of `$05A8 & $1F` = `$13` (feet
 *   `$90-$A7`); then `$E51C`: `$0589` = `$05A9` = `$84` (briefing 4), and the retry `$05AA` = `$8A` if a
 *   must-be-killed object is left (`$E54B-$E566`, jumped over by visit.ts' `pass`); the door script
 *   (`$D7B7`) then walks him in and `$0589` goes to `$0500` ~120 frames later. The same kind ends
 *   level 1 (columns 179-180, `0F D1 82 89`). `experiments/end-3-door.ts`: `$E5C9` on frame 2039 with
 *   pad `$09` (Up + Right) and feet `$A0`, `$0589` = `$84`; the level ends on 2159.
 * - The pits: kind `$1F` records (`$E737`, trigger 1) at columns 89-102 and 153-169. Unless the hero
 *   is in the air or flashing (`$FC|$05EB|$A7` ≠ 0, `$E740`), byte 2 is compared with `$05DF` and byte 3
 *   with the feet `$05E1` (`$05A8` bit 6: fall above the line, else below) and a hit starts the fall
 *   `$DC2C` (`$E76F`) to `$050C` = `$C1` (set by column 4's kind `$26`, `$E883`). The street's feet run
 *   `$A0` (Up held) to `$BF` (Down held); the first pit's columns 93-94 want feet ≥ `$C0` and 95-99
 *   ≤ `$9F`, the second's 157-161 ≥ `$C0` and 162-166 ≤ `$9F`: no feet on the street stands there, the
 *   hero must be in the air over 7 columns (56 px) and land on the far side's line (col 100 ≤ `$A7`,
 *   101 ≤ `$AF`, 102 ≤ `$B7`). The jump is B (`$FCBE` → `$FCF5`, power `$FD` = `$28`): 40 px up,
 *   ~55 frames, ~8.5 columns at the walk's 1.25 px a frame, landing at its take-off feet (`$05EB`;
 *   Up in the air moves that line only ~4 px). `experiments/end-3-pit.ts` tried jumps from columns
 *   89-92 at feet `$B3`, `$AF` (Up held), `$BF` (Down held) and from the top lane (`$A0`, falls at
 *   column 89, `$A0` < `$A4`): every landing is a fall (columns 96-99). Not found how a player gets
 *   over (a run-up, a platform object…).
 * - The help, a poke standing for a jump that clears the pit: the pit test `$E749` (reached only when
 *   the hero is on the ground) is jumped over to its `RTS` (`$E761`), as the game itself skips it while
 *   he is in the air (`$E740-$E747`). From hero column 214 B (the jump) is let go, and Up is held from
 *   column 226: he walks up to feet `$A0` (row 20) and enters column 229 on the ground with Up held.
 *   (Up held from column 214 takes him to feet `$7F`, where a tower stops the walk at column 219.)
 */
import type { Help } from './help.ts';

const help: Help = {
  exec(run, pc) {
    const m = run.m;
    if (pc === 0xe749 && m.prgOffset(pc) === 0x6749) m.nes.cpu.pc = 0xe761;
  },
  frame(run, b) {
    const col = run.m.ram[0x508];
    if (col < 214) return b;
    return (b & ~0x02) | (col >= 226 ? 0x10 : 0);
  },
};
export default help;
