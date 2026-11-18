/**
 * The TAS played on this NES in step with FCEUX (proven by sync.ts over the whole movie, STATUS §3):
 * a frame of FCEUX's ends at line 241 before the NMI, so the pad changes there.
 *
 *   const run = new Run();  run.to(5000);  // the machine as FCEUX had it after movie frame 5000
 *
 * After `to(f)` the RAM is FCEUX's after frame f (as the capture logs it) and the PPU's picture is
 * the frame FCEUX showed then.
 */
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { Machine, loadStateFile, saveStateFile } from './machine.ts';
import { romFile } from './rom.ts';
import { prg } from './level.ts';

/** The TAS as published (converted from the bk2 by bk2-to-fm2.ts). */
export const FM2_PUBLISHED = new URL('../fceux/xtremal93-punisher-the.fm2', import.meta.url).pathname;
/** The movie this NES plays: the published one, or `MOVIE=` another (a resynced one, STATUS §2). */
export const FM2 = process.env.MOVIE ?? FM2_PUBLISHED;

/** The .fm2's pad 1 per line, as this NES's bits (A 1 … right 128). Line i is movie frame i + 1. */
export function fm2Pads(path = FM2, port = 1): number[] {
  const bits = [128, 64, 32, 16, 8, 4, 2, 1];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .map((l) => [...(l.split('|')[1 + port] ?? '')].reduce((b, c, i) => (c !== '.' && c !== ' ' ? b | bits[i] : b), 0));
}

/** The capture frame this NES's first line 241 ends (sync.ts --off 2). */
export const FIRST = 2;

/**
 * `BOSS_DRAIN=n`: in a boss room (`$030F`) the boss's damage `$06E5` goes up by 1 every n frames until
 * the room's full bar (127, STATUS §11) — the bar drains as if he were hit. The bot's movie
 * `fceux/bot-v2.fm2` was played with BOSS_DRAIN=8, and plays the same only with it.
 */
export const BOSS_DRAIN = Number(process.env.BOSS_DRAIN ?? 0);
export function drainBoss(ram: Uint8Array, frame: number) {
  if (!BOSS_DRAIN || ram[0x30f] === 0 || frame % BOSS_DRAIN !== 0) return;
  if (ram[0x6e5] < 127) ram[0x6e5]++;
  // Hitman's room (`$0309` = 3): the fight ends with his helicopter's parts, not the bar. Each part's
  // hits `$05D3 + slot` go up to one short of its kind's threshold (`$A5F2 + $037B`: the guns 16,
  // the rotor 32), the guns first; the bot's next hit on it brings it down (`$ABEB`, `$AC37`).
  if (ram[0x309] !== 3) return;
  for (const slot of [4, 5, 3]) {
    const kind = ram[0x37b + slot];
    if (kind >= 0x80) continue;
    const need = prg[12 * 0x2000 + 0x5f2 + kind] - 1;
    if (ram[0x5d3 + slot] < need) ram[0x5d3 + slot]++;
    return;
  }
}

export class Run {
  readonly m: Machine;
  readonly pads = fm2Pads();
  /** Pad 2 (the TAS presses its Up seven times). */
  readonly pads2 = fm2Pads(FM2, 2);
  /** The movie frame the last line 241 ended. */
  frame = FIRST - 1;

  /**
   * FCEUX's RAM per movie frame, laid over this NES's at the frame's line 241 from `overlayFrom`
   * on (Cliffhanger needed it for its last fight; Terminator 2 has not so far).
   */
  overlay: Map<number, Uint8Array> | null = null;
  overlayFrom = Infinity;

  constructor(m = new Machine(romFile())) {
    this.m = m;
    m.nes.beforeVblank = () => {
      this.frame++;
      // play.ts counts this frame one more (its `frame` is the pad's index + 1): the movie was made so.
      drainBoss(m.ram, this.frame + 1);
      const theirs = this.frame >= this.overlayFrom ? this.overlay?.get(this.frame) : undefined;
      if (theirs) m.ram.set(theirs);
      m.nes.buttons = this.pads[this.frame] ?? 0; // movie frame frame + 1 is line `frame`
      m.nes.buttons2 = this.pads2[this.frame] ?? 0;
    };
  }

  /** Follow the FCEUX capture's RAM from movie frame `from` on (see `overlay`). */
  follow(capture: Iterable<{ frame: number; ram: Uint8Array }>, from: number) {
    this.overlay = new Map();
    for (const c of capture) if (c.frame >= from) this.overlay.set(c.frame, c.ram.slice());
    this.overlayFrom = from;
  }

  /**
   * A run at movie frame `f`, from a state cached in runs/states/ (made the first time; the key is
   * the movie's name and size and the switches that change the game: GENIE, HOLD, POLL_WIN,
   * VBLANK_STRADDLE). The picture comes with the next frame.
   */
  static at(f: number): Run {
    const run = new Run();
    // Before the first line 241 the run is at power-on: nothing to cache, and a state loaded with
    // `frame = f` would shift the pads by a frame.
    if (f <= FIRST - 1) return run;
    const env = ['GENIE', 'HOLD', 'POLL_WIN', 'VBLANK_STRADDLE', 'BOSS_DRAIN'].map((k) => process.env[k] ?? '').join('_').replace(/[^A-Za-z0-9_]/g, '');
    const dir = 'runs/states';
    const path = `${dir}/${basename(FM2)}-${statSync(FM2).size}-${env}-${f}.bin`;
    if (existsSync(path)) {
      loadStateFile(run.m, path);
      run.frame = f;
    } else {
      run.to(f);
      mkdirSync(dir, { recursive: true });
      saveStateFile(run.m, path);
    }
    return run;
  }

  /** Run until movie frame `f` has ended and its picture is drawn. */
  to(f: number) {
    while (this.frame < f) this.m.frame(this.m.nes.buttons);
  }
}
