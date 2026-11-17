/**
 * The TAS played on this NES in step with FCEUX (proven by sync.ts over the whole movie, STATUS §3):
 * a frame of FCEUX's ends at line 241 before the NMI, so the pad changes there.
 *
 *   const run = new Run();  run.to(5000);  // the machine as FCEUX had it after movie frame 5000
 *
 * After `to(f)` the RAM is FCEUX's after frame f (as the capture logs it) and the PPU's picture is
 * the frame FCEUX showed then.
 */
import { readFileSync } from 'node:fs';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';

export const FM2 = new URL('../fceux/dragonxyk-robocop-3.fm2', import.meta.url).pathname;

/** The .fm2's pad 1 per line, as this NES's bits (A 1 … right 128). Line i is movie frame i + 1. */
export function fm2Pads(path = FM2): number[] {
  const bits = [128, 64, 32, 16, 8, 4, 2, 1];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .map((l) => [...(l.split('|')[2] ?? '')].reduce((b, c, i) => (c !== '.' && c !== ' ' ? b | bits[i] : b), 0));
}

/**
 * The status bar's wait at $D1C4 (`LDA $2002 / AND #$C0 / BEQ`) as FCEUX left it where this NES's
 * timing cannot (STATUS §3). At level 3's start no sprite-0 hit comes (sprite 0 at x 254 over a
 * clear background), so the loop can only leave on the vblank flag, and whether its read lands in
 * the four cycles FCEUX shows the flag before the NMI is a race to the cycle: FCEUX left on its
 * frame 8214, after five lag frames (8209-8213). Here the reads of those frames see neither bit,
 * and the first read in frame 8214 sees the flag.
 */
export const POLL_HOLD: [number, number] = [8209, 8213];
export const POLL_LEAVE = 8214;

/** `completed()`: the movie frame the last line 241 ended (FCEUX's frame k runs from line 240 to 239 here). */
export function pinPolls(m: Machine, completed: () => number) {
  let left = false;
  m.answer = (a, v, pc) => {
    if (pc !== 0xd1c4 || (a & 0xe007) !== 0x2002) return v;
    const k = completed() + (m.nes.line === 240 ? 2 : 1);
    if (k >= POLL_HOLD[0] && k <= POLL_HOLD[1]) return v & ~0xc0;
    if (k === POLL_LEAVE && !left) {
      left = true;
      return v | 0x80;
    }
    return v;
  };
}

/**
 * Off the run (a hack's clip, a level started by a code), where nothing pins the race: the status
 * bar's wait at `$D1C4` sees the vblank flag whenever it reads `$2002` in vblank (lines 241-260) —
 * the way FCEUX can leave the loop when no sprite-0 hit comes (STATUS §3). Here the NMI's own read
 * clears the flag before the loop's, and the game would stay in the loop for good (level 2 started
 * from the title, STATUS §12; FCEUX runs it, `fceux/hack/`).
 */
export function leaveOnFlag(m: Machine) {
  const before = m.answer;
  m.answer = (a, v, pc) => {
    v = before ? before(a, v, pc) : v;
    return pc === 0xd1c4 && (a & 0xe007) === 0x2002 && m.nes.line === 240 ? v | 0x80 : v;
  };
}

/** The capture frame this NES's first line 241 ends (sync.ts --off 2). */
export const FIRST = 2;

export class Run {
  readonly m: Machine;
  readonly pads = fm2Pads();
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
    if (process.env.PIN_POLLS !== '0') pinPolls(m, () => this.frame);
    m.nes.beforeVblank = () => {
      this.frame++;
      const theirs = this.frame >= this.overlayFrom ? this.overlay?.get(this.frame) : undefined;
      if (theirs) m.ram.set(theirs);
      m.nes.buttons = this.pads[this.frame] ?? 0; // movie frame frame + 1 is line `frame`
    };
  }

  /** Follow the FCEUX capture's RAM from movie frame `from` on (see `overlay`). */
  follow(capture: Iterable<{ frame: number; ram: Uint8Array }>, from: number) {
    this.overlay = new Map();
    for (const c of capture) if (c.frame >= from) this.overlay.set(c.frame, c.ram.slice());
    this.overlayFrom = from;
  }

  /** Run until movie frame `f` has ended and its picture is drawn. */
  to(f: number) {
    while (this.frame < f) this.m.frame(this.m.nes.buttons);
  }
}
