/**
 * A player for The Punisher with no TAS (STATUS §4): from the RAM after a frame, the pad for the
 * next one. On the menus it presses Start or A now and then; in play it moves the crosshair
 * (`$032B/$032C`, the d-pad) onto the nearest enemy among object slots 2-13 (objects-now.ts) and
 * fires A every other frame; with no enemy on screen it holds right, and the Punisher walks on.
 * The health is kept by the Game Genie codes XTKZVOXK, AAVXNPZA and SZUZPVSE (STATUS §3), so it never dies.
 */
import { BUTTON, type Machine } from './machine.ts';

export interface Target {
  slot: number;
  x: number;
  y: number;
  kind: number;
}

/** Enemies on screen: slots 2-13 alive, kind (their hit points) above 0, inside the picture. */
export function targets(ram: Uint8Array): Target[] {
  const scroll = ram[0xc9] | (ram[0xca] << 8);
  const out: Target[] = [];
  for (let s = 2; s < 14; s++) {
    const kind = ram[0x37b + s];
    if (kind === 0xff || kind === 0 || kind >= 0x80) continue;
    const x = (ram[0x3b7 + s] | (ram[0x3d5 + s] << 8)) - scroll;
    const y = ram[0x44d + s] | (ram[0x46b + s] << 8);
    if (x < -8 || x > 263 || y > 240) continue;
    out.push({ slot: s, x, y, kind });
  }
  return out;
}

export interface BotOptions {
  /** How far above an object's y (its feet) to aim. */
  aimUp: number;
  /** How far right of an object's x to aim. */
  aimRight: number;
  /** Frames a target may be fired at without losing hit points before it is left alone (for `rest` frames). */
  patience: number;
  rest: number;
  /** The crosshair's own offset: a shot lands at y + 11 (`$F0FA`). */
  shotDown: number;
}

export const DEFAULTS: BotOptions = { aimUp: 18, aimRight: 12, shotDown: 11, patience: 400, rest: 200 };

export class Bot {
  frame = 0;
  readonly opt: BotOptions;
  /** The slot fired at, its hit points then, and since when; slots left alone until a frame. */
  private aim = { slot: -1, kind: 0, since: 0 };
  private readonly skip = new Map<number, number>();
  /** The last frame there was something to fire at. */
  private lastTarget = 0;
  /**
   * Each object's hit box as the game last tested it against a shot (`$A821`, X the slot: `$83/$84`
   * left, `$85/$86` right, `$87/$88` top, `$89/$8A` bottom, world coordinates), its centre kept.
   */
  readonly boxes = new Map<number, { x: number; y: number; w: number; h: number; frame: number }>();
  constructor(opt: Partial<BotOptions> = {}) {
    this.opt = { ...DEFAULTS, ...opt };
  }

  /** Watch the game's hit tests on this machine (keeps any exec hook already there). */
  attach(m: Machine) {
    const before = m.hooks.exec;
    m.hooks.exec = (pc) => {
      before?.(pc);
      if (pc !== 0xa821 || m.prgOffset(pc) !== 0x18821) return;
      const r = m.ram;
      const w = (lo: number) => r[lo] | (r[lo + 1] << 8);
      this.boxes.set(m.cpu.x, { x: (w(0x83) + w(0x85)) / 2, y: (w(0x87) + w(0x89)) / 2, w: w(0x85) - w(0x83), h: w(0x89) - w(0x87), frame: this.frame });
    };
  }

  /** Whether the game is in play: the Punisher in slot 0 and the crosshair in slot 1, both kind $80. */
  static inPlay(ram: Uint8Array) {
    // (The Punisher's type is 0 or 1 with a gun, 5 in a fist fight; the crosshair's 7-9 by the gun.)
    return ram[0x37b] === 0x80 && ram[0x37c] === 0x80 && ram[0x579] < 0x10;
  }

  pad(ram: Uint8Array): number {
    this.frame++;
    // Menus: Start, A, and left now and then — the mission select keeps its cursor on a mission done
    // ("POST NO BILLS"), and the one left to play is to its left.
    if (!Bot.inPlay(ram)) {
      const k = this.frame % 60;
      return k === 0 ? BUTTON.start : k === 20 ? BUTTON.A : k === 40 ? BUTTON.left : 0;
    }
    const cx = ram[0x32b];
    const cy = ram[0x32c] + this.opt.shotDown;
    const fire = this.frame & 1 ? BUTTON.A : 0;
    // Only what can be hit now: a hit box the game tested lately, not an empty one (a gunman hidden
    // behind the parapet has none until he rises). Before any shot has been tested, everything.
    const live = (t: Target) => {
      const box = this.boxes.get(t.slot);
      return !box || this.frame - box.frame > 30 || (box.w > 0 && box.h > 0 && box.w < 200 && box.h < 200);
    };
    const all = targets(ram).filter((t) => (this.skip.get(t.slot) ?? 0) <= this.frame);
    let ts = all.filter(live);
    if (ts.length) this.lastTarget = this.frame;
    // Long with nothing hittable: try the rest too, by the aim offsets (a box may come with a pose),
    // half the time, wandering the other half.
    else if (this.frame - this.lastTarget > 240 && Math.floor(this.frame / 300) % 2 === 0) ts = all;
    if (!ts.length) {
      // Nothing to hit for long (the screen locked on waiting spawners): walk the crosshair, and the
      // Punisher with it, back and forth across the screen and up and down, firing all the while.
      const idle = this.frame - this.lastTarget;
      if (idle < 240) return BUTTON.right | (this.frame % 8 === 0 ? BUTTON.A : 0);
      const leg = Math.floor(idle / 120) % 4;
      const dir = [BUTTON.left | BUTTON.up, BUTTON.left | BUTTON.down, BUTTON.right | BUTTON.up, BUTTON.right | BUTTON.down][leg];
      return dir | fire;
    }
    const kept = ts.find((t) => t.slot === this.aim.slot);
    const t = kept ?? ts.reduce((a, b) => (Math.abs(a.x - cx) + Math.abs(a.y - cy) <= Math.abs(b.x - cx) + Math.abs(b.y - cy) ? a : b));
    if (!kept || t.kind < this.aim.kind) this.aim = { slot: t.slot, kind: t.kind, since: this.frame };
    else if (this.frame - this.aim.since > this.opt.patience) {
      this.skip.set(t.slot, this.frame + this.opt.rest);
      this.aim = { slot: -1, kind: 0, since: 0 };
    }
    const box = this.boxes.get(t.slot);
    const scroll = ram[0xc9] | (ram[0xca] << 8);
    // A shot lands at the crosshair's x - 3 (`$F0E9`) and y + 11.
    const tx = box && this.frame - box.frame < 30 ? box.x - scroll + 3 : t.x + this.opt.aimRight;
    const ty = box && this.frame - box.frame < 30 ? box.y : t.y - this.opt.aimUp;
    if (process.env.BOT_DEBUG && this.frame % 30 === 0)
      console.log(`bot ${this.frame}: slot ${t.slot} at ${t.x},${t.y}${box ? ` box ${box.x - scroll},${box.y} (${this.frame - box.frame} ago)` : ''} -> aim ${tx},${ty}; crosshair ${cx},${cy}; ${ts.length} targets`);
    let b = fire;
    // A target the gun has not got rid of in a while (a boss: the tank shrugs off bullets): the
    // special weapon too, every 30 frames, while there is any (`$0320`).
    if (this.frame - this.aim.since > 120 && this.frame % 30 === 15 && ram[0x320] > 0) b = BUTTON.B;
    if (tx > cx + 3) b |= BUTTON.right;
    else if (tx < cx - 3) b |= BUTTON.left;
    if (ty > cy + 3) b |= BUTTON.down;
    else if (ty < cy - 3) b |= BUTTON.up;
    return b;
  }
}
