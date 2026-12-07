/**
 * Level 4's end (the flight to New L.A., "DESTROY HIS DRUG SATELLITE ON THE WAY"): shoot down the
 * satellite.
 *
 * - The records (`experiments/end-all-records.ts 4`; the 64-column map wraps, `$B3` = `$FF`): column 25
 *   holds kind `$21` (`21 80 0D 0C`, `$E7F6`), which puts object type `$0D` — the satellite — in one
 *   of the 5 object slots (`$0551,X` the type, `$05F6,X` = 25 its column, `$05EC,X`/`$05F1,X` its
 *   x/y, `$0560,X` its hit points: 20 = `$14`). Columns 15-18 hold kind `$22` (`22 00 85 19`, `$E833`),
 *   which sets `$B1` = `$85` (briefing 5) and `$B2` = `$19` (column 25) each time the hero passes them.
 * - A hit (`$EBF4`) takes the damage `$0519` off `$0560,X`; at 0 the slot is flagged dying
 *   (`$0556,X` | `$10`, `$EC13`) and then removed (`$EE3C` → `$EE4B`): its column's record is cleared
 *   (`$EE6C`) and `$E4D0` is called with the column. Column 25 = `$B2` → `$05A9` = `$B1` and `$E4B0`
 *   writes `$0589` = `$85`, the next scene (success; level 4 has no retry). Proved by
 *   `experiments/end-4-satellite.ts` (without this help the satellite's slot is never removed in
 *   4 000 frames: the walk's shots never meet it).
 * - The help plays the pad: it steers the ship (`$05E0`/`$05E1`) to the satellite's height and to its
 *   left (the ship fires right), and fires with A every other frame. (The walk's B is not the fire:
 *   the pad's new presses are dispatched at `$83A8-$83ED`, A → `$FC75`, which in a level sets the shot
 *   request `$05E3` = `$FF` at `$FCA5`; B → `$FCBE`, the jump, `$FCF5-$FD0D`.)
 */
import type { Help } from './help.ts';

/** The slot (0-4) of the satellite: the object spawned from column 25, or -1. */
const slotOf = (ram: Uint8Array) => [0, 1, 2, 3, 4].find((x) => ram[0x551 + x] !== 0xff && ram[0x5f6 + x] === 0x19) ?? -1;

const help: Help = {
  frame(run, b) {
    const ram = run.m.ram;
    const x = slotOf(ram);
    if (x < 0) return b;
    const dy = ram[0x5f1 + x] - ram[0x5e1];
    const dx = ram[0x5ec + x] - 0x30 - ram[0x5e0];
    let pad = run.frame % 2 ? 0x01 : 0; // A every other frame: A fires (`$FC75` → `$FCA5`, `$05E3` = `$FF`)
    if (dy > 3) pad |= 0x20; // Down
    else if (dy < -3) pad |= 0x10; // Up
    if (dx > 4) pad |= 0x80; // Right
    else if (dx < -4) pad |= 0x40; // Left
    return pad;
  },
};
export default help;
