/**
 * The machinery of the hack experiments (known-codes.ts, our-codes.ts): the TAS on the headless NES
 * with states taken at given frames on one pass, then trials from them — Game Genie codes put on and
 * off (the CPU's reads of $8000-$FFFF answered when the cartridge byte is the compare value, as
 * libs/kit/src/game-genie.ts does) and RAM cells held (m.pins: the reads answered, FCEUX's cheats),
 * the run's pads or scripted ones. Not run by itself.
 */
import { Run } from '../../libs/kit/src/run.ts';
import { loadState, saveState } from '../../libs/kit/src/machine.ts';
import { decode, type Code } from '../../libs/kit/src/game-genie.ts';

export type HackSet = { gg?: string; ram?: string };
export const R = 128, L = 64, D = 32, U = 16, START = 8, SELECT = 4, B = 2, A = 1;

export class Trials {
  readonly run = new Run();
  readonly m = this.run.m;
  readonly r = this.run.m.ram;
  private genie = new Map<number, Code>();
  private states = new Map<number, ReturnType<typeof saveState>>();
  private original: number[];

  constructor(starts: number[]) {
    for (const f of [...starts].sort((a, b) => a - b)) {
      this.run.to(f);
      this.states.set(f, saveState(this.m));
    }
    this.original = [...this.run.pads];
    const nes = this.m.nes as unknown as { read(a: number): number };
    const read = nes.read.bind(nes);
    nes.read = (a: number) => {
      const v = read(a);
      const c = a >= 0x8000 ? this.genie.get(a) : undefined;
      return c && (c.compare === undefined || c.compare === v) ? c.value : v;
    };
  }

  /**
   * From frame `from` (one of the starts), `n` frames with the set on (null: the game), `each` after
   * every frame. pads(f): movie frame f's buttons (undefined: the run's own); poke: RAM put once at `from`.
   */
  trial(set: HackSet | null, from: number, n: number, each: (f: number) => void, opts: { pads?: (f: number) => number | undefined; poke?: Record<number, number> } = {}) {
    const s = this.states.get(from);
    if (!s) throw new Error(`no state at ${from}`);
    loadState(this.m, s);
    this.run.frame = from;
    this.m.patched = true; // never write the run's cached states from here
    const pads = this.run.pads;
    pads.splice(0, pads.length, ...this.original);
    if (opts.pads) for (let f = from + 1; f <= from + n; f++) { const b = opts.pads(f); if (b !== undefined) pads[f - 1] = b; }
    for (const [a, v] of Object.entries(opts.poke ?? {})) this.r[Number(a)] = v;
    this.genie = new Map((set?.gg ?? '').split(/\s+/).filter(Boolean).map(decode).map((c) => [c.address, c]));
    this.m.pins.clear();
    for (const c of (set?.ram ?? '').split(/\s+/).filter(Boolean)) {
      const [a, v] = c.split(':').map((h) => parseInt(h, 16));
      this.m.pins.set(a, v);
    }
    for (let f = from + 1; f <= from + n; f++) {
      this.run.to(f);
      each(f);
    }
    this.genie = new Map();
    this.m.pins.clear();
    pads.splice(0, pads.length, ...this.original);
  }

  /** The game and each set over the same frames: one line each. */
  compare(name: string, sets: [string, HackSet | null][], from: number, n: number, start: () => any, each: (f: number, acc: any) => void, show: (acc: any) => string, opts: Parameters<Trials['trial']>[4] = {}) {
    const lines = sets.map(([label, set]) => {
      const acc = start();
      this.trial(set, from, n, (f) => each(f, acc), opts);
      return `${label}: ${show(acc)}`;
    });
    console.log(`${name} (frames ${from + 1}-${from + n}):\n    ${lines.join('\n    ')}`);
  }
}
