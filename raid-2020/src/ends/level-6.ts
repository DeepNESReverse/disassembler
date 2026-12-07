/**
 * Level 6's end (scene 6, the control center: one screen, the object records at `$C228`, 4 bytes a map
 * column, `src/experiments/end-5-records.ts 6`).
 *
 * **The end condition.** Column 8 (x 64) holds a kind-`$2F` object (record `2F 0C 05 00`, the "INSERT
 * CARD" console): its handler `$E989` reads item `$05A9` = 5, i.e. `$0583+5` = **`$0588`, Pitbull's
 * computer card**; while it is 0 it returns, once nonzero it starts the script `$D7D5` (`$D319`), which
 * ends the game with the next scene **`$87`** (the ending text "CONGRATULATIONS SHADOW!"). The kind's
 * trigger mask `$E2EF,$2F` = `$9D` includes bit 0, the hero's own scan (`$E19A`: the hero's column `$0508`
 * and his rows `$0533/$0534`), so the hero only has to stand on the console's column.
 *
 * **The card.** Column 28 (x 224) holds a kind-`$21` record `21 80 16 0F` spawning enemy type `$16`,
 * Pitbull (enemy slot 0 in every run: `$0551` = `$16`). His health is `$0560,X` = 20; each hit of the
 * hero's shot takes `$BF` (1) off (`$DDEF` → `$EBDE`); at 0 he dies (`$0556` bit 4 → `$EFF1` → `$EC60`
 * → `$ED50`) and his drop `$A3C5,$16` = `$85` gives item 5: `$E8E3` `INC $0583,X` → `$0588` = 1 (picked
 * up by touch, `$DD7E-$DDAA`). The card lies nowhere on the map: it is Pitbull's.
 *
 * **The pad.** The hero fires with the pad's **A** (`$01`): `$C0` (the shot in flight) is set to `$FF`
 * at `$D41F` only with A held. visit.ts' B every other frame is a jump, so its walk never hurts Pitbull
 * (his health stays 20). `src/experiments/end-6-pitbull.ts --chase 40 --fire 01 --fire-every 16
 * --console 44`: walk toward Pitbull (his x `$05EC`, y `$05F1` + `$20` against the hero's `$05E0/$05E1`),
 * turn to face him, A held 8 frames of 16 → he dies and the card is held on frame 1 308; then to x `$44`
 * (column 8) sweeping up and down → `$0500` = `$87` on frame 1 831.
 *
 * **The help** does the same with the pad only (no poke): chase and shoot the slot holding type `$16`,
 * then, with `$0588` ≠ 0, walk to the console.
 */
import type { Help } from './help.ts';

const PITBULL = 0x16;
const CONSOLE_X = 0x44; // column 8, the kind-$2F record

const help: Help = {
  frame(run) {
    const ram = run.m.ram;
    const f = run.frame;
    const hx = ram[0x5e0];
    const hy = ram[0x5e1];
    if (ram[0x588]) {
      // The card held: to the console, sweeping up and down over its rows.
      const b = Math.abs(hx - CONSOLE_X) > 2 ? (CONSOLE_X > hx ? 0x80 : 0x40) : 0;
      return b | (f % 128 < 64 ? 0x10 : 0x20);
    }
    let slot = 0;
    for (let k = 0; k < 5; k++) if (ram[0x551 + k] === PITBULL) slot = k;
    const px = ram[0x5ec + slot];
    const py = ram[0x5f1 + slot] + 0x20; // his feet, as the hero's $05E1
    let b = f % 16 < 8 ? 0x01 : 0; // A: fire
    if (Math.abs(px - hx) > 40) b |= px > hx ? 0x80 : 0x40;
    else if (f % 16 < 2) b |= px > hx ? 0x80 : 0x40; // a step toward him: face him
    if (py > hy + 4) b |= 0x20;
    else if (py < hy - 4) b |= 0x10;
    return b;
  },
};
export default help;
