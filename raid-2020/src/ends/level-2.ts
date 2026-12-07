/**
 * Level 2's end (the swamp, "A BACKUP BOAT IS HIDDEN IN THE SMALL DOCK"): steer the boat up into the
 * small dock at the top of column 108.
 *
 * - The records (`experiments/end-all-records.ts 2`; one 4-byte record per map column, `$B3D6,X×2`,
 *   loaded at `$D1EE`): column 108 (map x 864) holds `37 41 83 8B`, kind `$37`, handler `$EA3C`
 *   (the kind table `$E279`), trigger mask `$E2EF+$37` = `$0D`. The record loop `$E1ED` runs it when the
 *   hero enters the column (`$0508`, trigger 1, `$E19A`) and its row, `$05A8 & $1F` = 1, lies inside the
 *   hero's rows `$0534..$0533` (`$E22D-$E237`): the boat must be at the top of the screen (rows 0-3;
 *   along the walk it sails at rows 18-21 and never meets it).
 * - `$EA3C` looks through the scene's records for a must-be-killed object left (`$A197,X & ($05A8 &
 *   $C0) >> 3` = bit 3, the same test as `$E54B-$E564`): one left → `$05DC` = the level and the retry
 *   `$05AA` = `$8B` ("YOU HAVE NOT SAFEGUARDED THE SWAMP JUST YET"), none → the success `$05A9` = `$83`
 *   (briefing 3); `$EA75` writes it to `$0589`, which becomes `$0500` after the timer `$0513` (`$3C`).
 * - Proved by `experiments/end-2-dock.ts 1400 --from 950 --pad 'right+up 600'`: `$EA3C` runs on frame
 *   1084 (rows `$00-$03`), `$0589` = `$8B`, then scene `$8B` (the walk kills too few).
 * - The help: the walk goes on to the camera's end (768, so the whole map is seen), then Up is held
 *   until the boat is at the top (feet `$18`, rows 0-3), then Up + Left: it sails back left (the
 *   camera follows it back) into column 108, and — standing for visit.ts' `pass`
 *   on this end entry — the "one left" branch `$EA63` is jumped over to the success `$EA72`.
 */
import type { Help } from './help.ts';

/** The runs whose camera has reached the map's end (then the boat goes back left to the dock). */
const back = new WeakSet<object>();

const help: Help = {
  exec(run, pc) {
    const m = run.m;
    if (pc === 0xea63 && m.prgOffset(pc) === 0x6a63) m.nes.cpu.pc = 0xea72;
  },
  frame(run, b) {
    const ram = run.m.ram;
    // The camera's end, 768 = (`$A4B9+2` 128 tiles − 32) × 8: the whole map has been on screen.
    if (ram[0x3e2] * 256 + ram[0x3e1] >= 768) back.add(run);
    if (!back.has(run)) return b;
    // Up (right still held) to the top, feet `$05E1` = `$18`; then left + up, the walk's B kept.
    return ram[0x5e1] > 0x18 ? b | 0x10 : (b & ~0x80) | 0x40 | 0x10;
  },
};
export default help;
