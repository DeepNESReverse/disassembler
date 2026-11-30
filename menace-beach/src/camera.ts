/**
 * The camera driven from RAM, for the maps: the game moves its camera `$03EF:$03EE` (page, pixel)
 * at `$D716` by a step it gets from `$36` (`$D708 LDA $36 / JSR $9782`), and draws the columns that
 * come into view itself (`$D72E JSR $DA13`). With `$36` put in place as `$D708` reads it, the camera
 * goes where we want while the game does everything else: the background it draws, the objects it
 * places as their places come into view.
 *
 *   const cam = new Camera(run.m);  cam.speed = 0x04;  run.to(run.frame + 1)
 *
 * The hero is kept alive (`walk.ts`'s hearts and lives put back after every instruction) and, with
 * `freeze`, every object but him is freed each frame so nothing walks into the picture.
 */
import type { Machine } from './machine.ts';

export const CAMERA_LO = 0x3ee;
export const CAMERA_HI = 0x3ef;
export const SPEED = 0x36;
export const HEARTS = 0x174;
export const LIVES = 0x176;

export class Camera {
  /** The `$36` value the camera step is made from; null leaves the game's own. */
  speed: number | null = null;
  /** Free every object but the hero (slot 0) every frame (`$04D0,X` = $FF). */
  freeze = false;

  readonly m: Machine;

  constructor(m: Machine) {
    this.m = m;
    const exec = m.hooks.exec;
    m.hooks.exec = (pc) => {
      exec?.(pc);
      // `$D6FD LDA $36 / BNE`: with 0 the step is skipped, so the speed goes in before that test.
      if (pc === 0xd6fd && this.speed !== null) m.ram[SPEED] = this.speed;
    };
    const step = m.hooks.step;
    m.hooks.step = (pc, op) => {
      step?.(pc, op);
      if (m.ram[HEARTS] !== 15) m.ram[HEARTS] = 15;
      if (m.ram[LIVES] !== 4) m.ram[LIVES] = 4;
    };
  }

  /** The camera's x in the world: page × 256 + pixel. */
  get x(): number {
    return this.m.ram[CAMERA_HI] * 256 + this.m.ram[CAMERA_LO];
  }

  /** Called after each frame: frees the objects when `freeze` is on. */
  afterFrame() {
    if (!this.freeze) return;
    for (let s = 1; s < 16; s++) if (this.m.ram[0x4d0 + s] !== 0xff) this.m.ram[0x4d0 + s] = 0xff;
  }
}
