/**
 * The TAS played on this NES in step with FCEUX (once sync.ts says so, STATUS §3): a frame of FCEUX's
 * ends at line 241 before the NMI, so the pad changes there (game.json `run.padsAt` 240: at the
 * start of line 240, for a game that reads its pad in the main loop — Front Line, Thexder).
 *
 *   const run = new Run();  run.to(5000);  // the machine as FCEUX had it after movie frame 5000
 *
 * After `to(f)` the RAM is FCEUX's after frame f (as the capture logs it) and the PPU's picture is
 * the frame FCEUX showed then.
 *
 * Cached states (states.ts): a jump forward of more than `stateEvery` frames starts from the
 * nearest cached state, and every `stateEvery`-th frame the run passes is cached. Jumps are taken
 * only while no hook is set on the machine (`m.hooks`, `m.pins`): a tool that watches every frame
 * (take-pack's sound writes, a read hook over the whole run) plays them all. `to(f, { replay: true })`
 * plays them all anyway; `STATES=0` turns the cache off.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';
import { readMovie } from './movie.ts';
import { game, inGame } from './game.ts';
import { StateCache } from './states.ts';

/** The game's own hooks (game.json `setup`: a module exporting `setup(m, run)`), loaded once. */
const g = game();
const setupModule = g.setup ? await import(pathToFileURL(inGame(g.setup)).href) : null;
const setupSource = g.setup ? readFileSync(inGame(g.setup), 'utf8') : '';

/** The capture frame this NES's first line 241 ends (sync.ts --off 0: FCEUX's power-on, machine.ts). */
export const FIRST = g.run?.first ?? 0;

export class Run {
  readonly m: Machine;
  readonly pads: number[];
  readonly pads2: number[];
  /** The movie frames with a soft reset, but frame 1's: that is the power-on. */
  readonly resets: number[];
  /** The movie frame the last line 241 ended. */
  frame = FIRST - 1;
  readonly states: StateCache;

  /**
   * FCEUX's RAM per movie frame, laid over this NES's at the frame's line 241 from `overlayFrom`
   * on, all but the stack page — a last resort only (Bad Dudes' picture froze with it).
   */
  overlay: Map<number, Uint8Array> | null = null;
  overlayFrom = Infinity;

  constructor(m = new Machine(romFile(), g.machine)) {
    this.m = m;
    const movie = readMovie();
    this.pads = movie.pads.slice(1);
    this.pads2 = movie.pad2.slice(1);
    this.resets = [...movie.commands].filter(([f, c]) => c & 1 && f > 1).map(([f]) => f);
    const at240 = g.run?.padsAt === 240;
    m.nes.beforeVblank = () => {
      this.frame++;
      const theirs = this.frame >= this.overlayFrom ? this.overlay?.get(this.frame) : undefined;
      if (theirs) {
        m.ram.set(theirs.subarray(0, 0x100), 0);
        m.ram.set(theirs.subarray(0x200), 0x200);
      }
      if (this.resets.includes(this.frame + 2)) m.softReset(); // pressed at the next line 240
      m.nes.buttons = this.pads[this.frame] ?? 0; // movie frame frame + 1 is line `frame`
      m.buttons2 = this.pads2[this.frame] ?? 0;
    };
    if (at240)
      m.atFrameStart = () => {
        m.nes.buttons = this.pads[this.frame + 1] ?? 0;
        m.buttons2 = this.pads2[this.frame + 1] ?? 0;
      };
    setupModule?.setup?.(m, this);
    this.states = new StateCache(m, g.dir, [romFile(), readFileSync(inGame(g.fm2)), setupSource], g.run?.stateEvery ?? 1000);
  }

  /** Follow the FCEUX capture's RAM from movie frame `from` on (see `overlay`). */
  follow(capture: Iterable<{ frame: number; ram: Uint8Array }>, from: number) {
    this.overlay = new Map();
    for (const c of capture) if (c.frame >= from) this.overlay.set(c.frame, c.ram.slice());
    this.overlayFrom = from;
  }

  /** Nothing watches the machine: frames may be skipped by loading a state. */
  private unwatched(): boolean {
    const h = this.m.hooks;
    return !h.exec && !h.step && !h.read && !h.write && this.untouched();
  }

  /**
   * Nothing changed the game: no pins, no overlay, no Game Genie (`m.patched`), and the RAM is what
   * the last `to()` left (an experiment that poked a cell and plays on is not the TAS any more).
   * Only such a run writes or reads cached states.
   */
  private clean = true;
  private left: Uint8Array | null = null;
  private untouched(): boolean {
    if (this.left && !this.left.every((v, i) => v === this.m.ram[i])) this.clean = false;
    return this.clean && !this.m.patched && this.m.pins.size === 0 && !this.overlay;
  }

  /** Run until movie frame `f` has ended and its picture is drawn. */
  to(f: number, opts: { replay?: boolean } = {}) {
    const every = this.states.every;
    if (!opts.replay && f - this.frame > every && this.unwatched()) {
      const k = this.states.best(this.frame, f);
      if (k >= 0) {
        this.states.load(this.m, k);
        this.frame = k;
      }
    }
    const cache = this.untouched();
    while (this.frame < f) {
      this.m.frame(this.m.nes.buttons, this.m.buttons2);
      if (cache && this.frame > 0 && this.frame % every === 0) this.states.save(this.m, this.frame);
    }
    this.left = this.m.ram.slice();
  }
}
