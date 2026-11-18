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
    const env = ['GENIE', 'HOLD', 'POLL_WIN', 'VBLANK_STRADDLE'].map((k) => process.env[k] ?? '').join('_').replace(/[^A-Za-z0-9_]/g, '');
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
