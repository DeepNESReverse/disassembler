/**
 * A player for The Punisher with no TAS (STATUS §4): from the RAM after a frame, the pad for the
 * next one. On the menus it presses Start or A now and then; in play it moves the crosshair
 * (`$032B/$032C`, the d-pad) onto the nearest enemy among object slots 2-13 (objects-now.ts) and
 * fires A every other frame; with no enemy on screen it holds right, and the Punisher walks on.
 * The health is kept by the Game Genie codes XTKZVOXK, AAVXNPZA and SZUZPVSE (STATUS §3), so it never dies.
 */
import { BUTTON, type Machine } from './machine.ts';
import { listOf, template } from './objects.ts';

/**
 * The doors' GO signs by stage (`$0120`): every one is a hidden entry of the stage's list (STATUS §9),
 * made only when a shot lands on its 32-px cell; then it is shot down like any target and takes the
 * Punisher into the room behind (STATUS §6 "The doors"). [x, y] of the cell's middle.
 */
const DOORS = new Map<number, [number, number][]>();
function doorsOf(stage: number): [number, number][] {
  if (!DOORS.has(stage)) {
    DOORS.set(
      stage,
      listOf(stage)
        .filter((e) => e.t >= 0x80 && template(e.t).type === 0x07 && template(e.t).script === 0x0b)
        .map((e) => [(e.column >> 1) * 32 + 16, (e.y & 0xe0) + 16]),
    );
  }
  return DOORS.get(stage)!;
}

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
    // A door's GO sign (type $07, script $0B: STATUS §6 "The doors") is shot too, though its
    // `$037B` is $80: shot down, it takes the Punisher into the room behind.
    const door = kind === 0x80 && ram[0x579 + s] === 0x07 && ram[0x53d + s] === 0x0b;
    if (!door && (kind === 0xff || kind === 0 || kind >= 0x80)) continue;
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
  /** The special weapon (B): after this many frames on one target, every `specialEvery` frames;
   *  in a boss room (`$030F`) from the first frame. */
  specialAfter: number;
  specialEvery: number;
  /** In a boss's close fight (the Punisher's type 3-5): punch (A) every this many frames. */
  punchEvery: number;
  /** In a boss room: frames on one target with the boss's bar not growing before it is left alone. */
  bossPatience: number;
  /** In a boss room: aim at the weak spots (SPOTS) instead of the stages' way; frames without the
   *  bar growing before the next spot is tried. */
  weakSpots: boolean;
  spotPatience: number;
  /** In a boss room: the special weapon's period for every boss instead of BOSS_WAYS's (0: theirs). */
  bossSpecial: number;
  /** The old ways in a boss room (patience, the special weapon late, the crosshair in the close fight): for comparing. */
  oldBoss: boolean;
}

export const DEFAULTS: BotOptions = { aimUp: 18, aimRight: 12, shotDown: 11, patience: 400, rest: 200, specialAfter: 120, specialEvery: 30, punchEvery: 2, bossPatience: 200, weakSpots: true, spotPatience: 90, bossSpecial: 0, oldBoss: false };

/**
 * The bosses' weak spots: [slot 2's type, dx, dy] from slot 2's x/y, the middle of where
 * src/experiments/aim-grid.ts found the bar growing fastest (600 frames from the room's start,
 * STATUS §11); then a sweep of the rest (type -1) for a boss or a phase not measured.
 */
export const SPOTS: [number, number, number][] = [
  [0x19, 44, -16], // Jigsaw: 49 a 600 frames at dx 40-48, dy -32-0
  [0x1a, 44, -16],
  [0x16, 28, -16], // Kliegg's tank: 14 at dx 8-48, dy -16
  [0x1b, 48, -32], // Sijo: 10-14 anywhere (his bar goes in the close fights)
  [0x1c, 48, -32],
  [0x17, 44, -48], // Assassin: 43 at dx 40-48, dy -80 to -16
  [0x18, 20, -16], // Hitman's helicopter: 32 at dx 16-24, dy -16 (the left gun, slot 4)
  [0x14, 48, -24], // Kingpin: 18 at dx 40-48 (the grid's edge), dy -32 to -16
  [0x15, 48, -24],
  ...[-80, -64, -48, -32, -16, 0].flatMap((dy) => [-16, -8, 0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80].map((dx) => [-1, dx, dy] as [number, number, number])),
];

/**
 * How each boss is fought, by slot 2's type: `spots` the weak spot (SPOTS), `parts` the parts with a
 * hit box first (then the weak spot), `targets` the stages' way with the bar as the progress; and the
 * special weapon's period. Each the fastest of src/experiments/boss-try.ts's trials (STATUS §11).
 */
/**
 * Bosses made of parts that fly with them (Hitman's helicopter, slot 2 type $18): the parts in the
 * order to shoot, each [slot, dx, dy] from slot 2's x/y, aimed at while that slot is alive (`$037B`
 * < $80). The parts' own hit boxes lag behind a fast helicopter; a fixed offset from slot 2 does not
 * (src/experiments/aim-grid.ts: the left gun 32 a 600 frames at (20, -16); the rotor, once both guns
 * are down, 24 at (24, -52); the right gun is 48 px right of the left).
 */
export const PART_SPOTS: Record<number, [number, number, number][]> = {
  0x18: [
    [4, 20, -16],
    [5, 68, -16],
    [3, 24, -52],
  ],
};

export const BOSS_WAYS: Record<number, { how: 'spots' | 'parts' | 'targets'; special: number }> = {
  0x19: { how: 'spots', special: 10 }, // Jigsaw: 2 158 frames (the old bot's run: 7 340)
  0x1a: { how: 'spots', special: 10 },
  0x16: { how: 'targets', special: 10 }, // Kliegg: 2 264 (9 665)
  0x1b: { how: 'spots', special: 10 }, // Sijo: 3 589 (30 680)
  0x1c: { how: 'spots', special: 10 },
  0x17: { how: 'spots', special: 1000 }, // Assassin: 2 516 (7 757)
  0x18: { how: 'parts', special: 30 }, // Hitman
  0x14: { how: 'spots', special: 10 }, // Kingpin
  0x15: { how: 'spots', special: 10 },
};

export class Bot {
  frame = 0;
  readonly opt: BotOptions;
  /** The slot fired at, its hit points then, and since when; slots left alone until a frame. */
  private aim = { slot: -1, kind: 0, since: 0 };
  private readonly skip = new Map<number, number>();
  /** The last frame there was something to fire at. */
  private lastTarget = 0;
  /** The boss's bar `$06E5` the frame before. */
  private bar = 0;
  /** The doors' cells tried: the frame each was first aimed at. */
  private readonly doorTried = new Map<string, number>();
  private readonly doorStart = new Map<string, number>();
  /**
   * Each object's hit box as the game last tested it against a shot (`$A821`, X the slot: `$83/$84`
   * left, `$85/$86` right, `$87/$88` top, `$89/$8A` bottom, world coordinates), its centre kept.
   */
  readonly boxes = new Map<number, { x: number; y: number; w: number; h: number; frame: number; ox: number; oy: number }>();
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
      // The centre against the slot's own place then (`ox`, `oy`): a moving part is aimed at where it is now.
      const s = m.cpu.x;
      const x = (w(0x83) + w(0x85)) / 2;
      const y = (w(0x87) + w(0x89)) / 2;
      const sx = r[0x3b7 + s] | (r[0x3d5 + s] << 8);
      this.boxes.set(s, { x, y, w: w(0x85) - w(0x83), h: w(0x89) - w(0x87), frame: this.frame, ox: x - sx, oy: y - r[0x44d + s] });
    };
  }

  /** Whether the game is in play: the Punisher in slot 0 and the crosshair in slot 1, both kind $80. */
  static inPlay(ram: Uint8Array) {
    // (The Punisher's type is 0 or 1 with a gun, 5 in a fist fight; the crosshair's 7-9 by the gun.)
    return ram[0x37b] === 0x80 && ram[0x37c] === 0x80 && ram[0x579] < 0x10;
  }

  /** Per boss type (slot 2's `$0579`), the index into SPOTS being tried, and the last frame the bar grew. */
  private spot = new Map<number, number>();
  private grew = 0;

  /**
   * A boss room with the gun: the crosshair on the boss's weak spot, an offset from slot 2's x/y
   * (src/experiments/aim-grid.ts measured them: the bar `$06E5` grows only there), firing A, the
   * special weapon every `specialEvery` frames. While the bar does not grow for `spotPatience` frames,
   * the next offset of SPOTS is tried, and kept for that boss type once it pays.
   */
  private bossPad(ram: Uint8Array, cx: number, cy: number, fire: number): number {
    const type = ram[0x57b];
    if (ram[0x6e5] > this.bar) this.grew = this.frame;
    this.bar = ram[0x6e5];
    const scroll = ram[0xc9] | (ram[0xca] << 8);
    let tx: number;
    let ty: number;
    // First the boss's parts whose hit box the game tests (Hitman's guns, the tank's gunner): the
    // box's centre, each left alone for `rest` frames once the bar has not grown on it for
    // `bossPatience`.
    const known = BOSS_WAYS[type] ?? { how: 'parts', special: this.opt.specialEvery };
    const way = this.opt.bossSpecial ? { ...known, special: this.opt.bossSpecial } : known;
    const parts = [];
    for (let s = 3; s < 14 && way.how === 'parts'; s++) {
      const box = this.boxes.get(s);
      const kind = ram[0x37b + s];
      if (kind === 0xff || kind >= 0x80 || (this.skip.get(s) ?? 0) > this.frame) continue;
      if (box && this.frame - box.frame < 120 && box.w > 0 && box.h > 0 && box.w < 64 && box.h < 64) parts.push({ s, box });
    }
    const fixed = PART_SPOTS[type]?.find(([slot]) => ram[0x37b + slot] < 0x80);
    const part = fixed ? undefined : parts.find((p) => p.s === this.aim.slot) ?? parts[0];
    const fresh = fixed && this.boxes.get(fixed[0]);
    if (fixed && fresh && this.frame - fresh.frame < 30 && fresh.w > 0 && fresh.h > 0 && fresh.w < 64) {
      // The part's box as the game tested it lately (the hovering helicopter's rotor moves on it).
      tx = fresh.x - scroll + 3;
      ty = fresh.y;
    } else if (fixed) {
      tx = (ram[0x3b9] | (ram[0x3d7] << 8)) - scroll + fixed[1] + 3;
      ty = ram[0x44f] + fixed[2];
    } else if (part) {
      if (part.s !== this.aim.slot) this.aim = { slot: part.s, kind: 0, since: this.frame };
      else if (this.frame - Math.max(this.aim.since, this.grew) > this.opt.bossPatience) {
        this.skip.set(part.s, this.frame + this.opt.rest);
        this.aim = { slot: -1, kind: 0, since: 0 };
      }
      // Where the part is now, plus its box's place against it.
      const s = part.s;
      tx = (ram[0x3b7 + s] | (ram[0x3d5 + s] << 8)) + part.box.ox - scroll + 3;
      ty = ram[0x44d + s] + part.box.oy;
    } else {
      // Then slot 2's weak spot (SPOTS), the next one tried while the bar does not grow.
      let i = this.spot.get(type) ?? SPOTS.findIndex(([t]) => t === type);
      if (i < 0) i = 0;
      if (this.frame - this.grew > this.opt.spotPatience) {
        i = (i + 1) % SPOTS.length;
        this.grew = this.frame;
      }
      this.spot.set(type, i);
      const [, dx, dy] = SPOTS[i];
      // A shot lands at the crosshair's x - 3 (`$F0E9`) and y + 11 (cy has the 11 in it).
      tx = (ram[0x3b9] | (ram[0x3d7] << 8)) - scroll + dx + 3;
      ty = ram[0x44f] + dy;
    }
    let b = fire;
    if (ram[0x320] > 0 && this.frame % way.special === 15 % way.special) b = BUTTON.B;
    if (tx > cx + 2) b |= BUTTON.right;
    else if (tx < cx - 2) b |= BUTTON.left;
    if (ty > cy + 2) b |= BUTTON.down;
    else if (ty < cy - 2) b |= BUTTON.up;
    return b;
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
    // A boss room (`$030F`): the boss is never left alone, and the special weapon goes from the start.
    const boss = ram[0x30f] !== 0 && !this.opt.oldBoss;
    // A boss's close fight (the Punisher's type 3-5: fists up, kicking, ducking): A punches, the
    // crosshair does nothing (src/experiments/melee-try.ts: only A takes the boss's bar down).
    if (boss && ram[0x579] >= 3 && ram[0x579] <= 5) return this.frame % this.opt.punchEvery === 0 ? BUTTON.A : 0;
    // A door's hidden GO sign on screen, not out yet: its cell first, firing.
    if (!boss) {
      const scroll = ram[0xc9] | (ram[0xca] << 8);
      const stage = ram[0x120];
      for (const [i, [dx, dy]] of doorsOf(stage).entries()) {
        const sx = dx - scroll;
        const key = `${stage}:${i}`;
        // Tried while the cell is on screen, until its sign is out (then it is a target like any).
        if (sx < 16 || sx > 240 || this.doorTried.has(key)) continue;
        // (Not for ever: 600 frames a door at most, should the sign not come.)
        const start = this.doorStart.get(key) ?? this.frame;
        this.doorStart.set(key, start);
        if (this.frame - start > 600) {
          this.doorTried.set(key, this.frame);
          continue;
        }
        if (targets(ram).some((t) => ram[0x579 + t.slot] === 0x07 && ram[0x53d + t.slot] === 0x0b)) {
          this.doorTried.set(key, this.frame);
          continue;
        }
        let b = fire;
        if (sx + 3 > cx + 2) b |= BUTTON.right;
        else if (sx + 3 < cx - 2) b |= BUTTON.left;
        if (dy > cy + 2) b |= BUTTON.down;
        else if (dy < cy - 2) b |= BUTTON.up;
        return b;
      }
    }
    const way = boss ? BOSS_WAYS[ram[0x57b]] : undefined;
    if (boss && this.opt.weakSpots && way?.how !== 'targets') return this.bossPad(ram, cx, cy, fire);
    const every = (boss && this.opt.bossSpecial) || (way?.special ?? this.opt.specialEvery);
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
    // In a boss room the progress is the boss's bar (`$06E5`, STATUS §11), whatever was hit: the
    // target is kept while the bar grows, and left when it has not for `bossPatience` frames.
    else if (boss && ram[0x6e5] > this.bar) this.aim.since = this.frame;
    else if (this.frame - this.aim.since > (boss ? this.opt.bossPatience : this.opt.patience)) {
      this.skip.set(t.slot, this.frame + this.opt.rest);
      this.aim = { slot: -1, kind: 0, since: 0 };
    }
    this.bar = ram[0x6e5];
    const box = this.boxes.get(t.slot);
    const scroll = ram[0xc9] | (ram[0xca] << 8);
    // A shot lands at the crosshair's x - 3 (`$F0E9`) and y + 11.
    const tx = box && this.frame - box.frame < 30 ? box.x - scroll + 3 : t.x + this.opt.aimRight;
    const ty = box && this.frame - box.frame < 30 ? box.y : t.y - this.opt.aimUp;
    if (process.env.BOT_DEBUG && this.frame % 30 === 0)
      console.log(`bot ${this.frame}: slot ${t.slot} at ${t.x},${t.y}${box ? ` box ${box.x - scroll},${box.y} (${this.frame - box.frame} ago)` : ''} -> aim ${tx},${ty}; crosshair ${cx},${cy}; ${ts.length} targets`);
    let b = fire;
    // A target the gun has not got rid of in a while (a boss: the tank shrugs off bullets): the
    // special weapon too, every `specialEvery` frames, while there is any (`$0320`); a boss at once.
    const after = boss ? 0 : this.opt.specialAfter;
    if (this.frame - this.aim.since >= after && this.frame % every === 15 % every && ram[0x320] > 0) b = BUTTON.B;
    if (tx > cx + 3) b |= BUTTON.right;
    else if (tx < cx - 3) b |= BUTTON.left;
    if (ty > cy + 3) b |= BUTTON.down;
    else if (ty < cy - 3) b |= BUTTON.up;
    return b;
  }
}
