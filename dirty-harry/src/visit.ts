/**
 * Into a level of Dirty Harry on the headless NES without a TAS (none exists): our own presses, the
 * game's own passwords for levels 2 and 3 (the cartridge's texts at PRG $3D963/$3D99D: "the password
 * for level 2 is misty", "level 3 is bird"), and Harry kept alive by holding his health `$06DD` at
 * `$50` (full: its value on frame 1 512, the level's start; STATUS §4).
 *
 *   const v = new Visit(level);   // the machine on the level's first frame of play
 *   v.press(BUTTON.right, 60);
 */
import { BUTTON, Machine } from '../libs/kit/src/machine.ts';
import { romFile } from '../libs/kit/src/rom.ts';
import { game } from '../libs/kit/src/game.ts';

export { BUTTON };

// Five letters each: PRG $3E473 holds "mistybird clydegunny" — level 3's is "bird ", its last a blank.
const PASSWORDS: Record<number, string> = { 2: 'MISTY', 3: 'BIRD ' };

export class Visit {
  readonly m = new Machine(romFile(), game().machine);
  /** Called after every frame (check.ts' camera check). */
  onFrame: ((m: Machine) => void) | null = null;

  readonly level: 1 | 2 | 3;

  constructor(level: 1 | 2 | 3, opts: { immortal?: boolean } = {}) {
    this.level = level;
    // The title takes Start from about frame 1 300 (the credits loop before); the password screen
    // ("START GAME OR ENTER PASSWORD FOR LEVEL 2 OR LEVEL 3", cursor on "AAAAA") 150 frames later.
    this.wait(1300);
    this.press(BUTTON.start, 10);
    this.wait(150);
    const word = PASSWORDS[level];
    if (word) {
      // Up: the letter under the cursor A → B → …; Right: the next letter (src/experiments: pw stills).
      for (const ch of word) {
        // A blank is one Down from A (the pw stills); a letter, Up from A.
        if (ch === ' ') this.press(BUTTON.down, 2).wait(6);
        else for (let i = 0; i < ch.charCodeAt(0) - 65; i++) this.press(BUTTON.up, 2).wait(6);
        this.press(BUTTON.right, 2).wait(6);
      }
    }
    this.press(BUTTON.start, 10);
    // Play begins when the level's loader `$E941` has set `$0526` and the camera (`$E6`) runs.
    this.wait(120);
    // Held only from play on: held from power-on the game never gets past its start.
    if (opts.immortal !== false) this.m.pins.set(0x6dd, 0x50);
  }

  frame(buttons = 0) {
    this.m.frame(buttons);
    this.onFrame?.(this.m);
    return this;
  }
  wait(n: number) {
    for (let i = 0; i < n; i++) this.frame(0);
    return this;
  }
  press(buttons: number, n = 1) {
    for (let i = 0; i < n; i++) this.frame(buttons);
    return this;
  }
}
