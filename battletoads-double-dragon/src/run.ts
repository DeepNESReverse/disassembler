/**
 * The TAS played on this NES in step with FCEUX (proven by `sync.ts --off 0 --at240` over the whole movie, STATUS §3):
 * a frame of FCEUX's ends at line 241 before the NMI, so the pad changes there.
 *
 *   const run = new Run();  run.to(5000);  // the machine as FCEUX had it after movie frame 5000
 *
 * After `to(f)` the RAM is FCEUX's after frame f (as the capture logs it) and the PPU's picture is
 * the frame FCEUX showed then (`sync.ts --at240`: every RAM cell of every frame, STATUS §3).
 */
import { readFileSync } from 'node:fs';
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';
import { readMovie } from './movie.ts';

export const FM2 = new URL('../fceux/lobsterzelda-feos-battletoads-double-dragon.fm2', import.meta.url).pathname;

/** The .fm2's pad 1 per line, as this NES's bits (A 1 … right 128). Line i is movie frame i + 1. */
export function fm2Pads(path = FM2): number[] {
  const bits = [128, 64, 32, 16, 8, 4, 2, 1];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .map((l) => [...(l.split('|')[2] ?? '')].reduce((b, c, i) => (c !== '.' && c !== ' ' ? b | bits[i] : b), 0));
}

/** The capture frame this NES's first line 241 ends (sync.ts --off 0: FCEUX's power-on, machine.ts). */
export const FIRST = 0;

export class Run {
  readonly m: Machine;
  readonly pads = fm2Pads();
  /** Pad 2 per line, as `pads` (Baxter presses its Start once, STATUS §1). */
  readonly pads2 = readMovie(FM2).pad2.slice(1);
  /** The movie frames with a soft reset (STATUS §3), but frame 1's: that is the power-on. */
  readonly resets = [...readMovie(FM2).commands].filter(([f, c]) => c & 1 && f > 1).map(([f]) => f);
  /** The movie frame the last line 241 ended. */
  frame = FIRST - 1;

  /**
   * FCEUX's RAM per movie frame, laid over this NES's at the frame's line 241 from `overlayFrom`
   * on, all but the stack page, which holds this CPU's own return addresses (Cliffhanger needed it
   * for its last fight; Bad Dudes needs none, STATUS §3).
   */
  overlay: Map<number, Uint8Array> | null = null;
  overlayFrom = Infinity;

  constructor(m = new Machine(romFile())) {
    this.m = m;
    // FCEUX's frame starts at its line 240, and so does its next pad: the pads change there, not at
    // line 241 (the game reads them in its main loop, at line 240 on movie frame 7 302: STATUS §3).
    const ppu = m.ppu as unknown as { scanline(l: number): void };
    const scanline = ppu.scanline.bind(ppu);
    ppu.scanline = (line) => {
      if (line === 240) {
        m.nes.buttons = this.pads[this.frame + 1] ?? 0;
        m.buttons2 = this.pads2[this.frame + 1] ?? 0;
      }
      scanline(line);
    };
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
  }

  /** Follow the FCEUX capture's RAM from movie frame `from` on (see `overlay`). */
  follow(capture: Iterable<{ frame: number; ram: Uint8Array }>, from: number) {
    this.overlay = new Map();
    for (const c of capture) if (c.frame >= from) this.overlay.set(c.frame, c.ram.slice());
    this.overlayFrom = from;
  }

  /** Run until movie frame `f` has ended and its picture is drawn. */
  to(f: number) {
    while (this.frame < f) this.m.frame(this.m.nes.buttons, this.m.buttons2);
  }
}
