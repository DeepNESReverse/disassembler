/**
 * The game's random numbers come from `$79`, which the main loop counts up while it waits for the
 * NMI (`$F89A INC $79 / JMP $F89A`) and the NMI steps as an LFSR (`$EB36`): how many counts a frame
 * gets hangs on where the NMI falls against the CPU's cycles, which NesHawk (the TAS's emulator) and
 * FCEUX put differently (STATUS §2). This plays the movie on this NES with the timing moved:
 *   - `dma`: the cycles a `$4014` sprite DMA takes (FCEUX 512; the console 513, or 514 on an odd
 *     cycle: `p`, or an even one: `q`);
 *   - `nmi`: cycles added to the NMI's delay after the vblank flag;
 *   - `lead`: empty frames put in front of the movie (or taken out, < 0);
 * and reports the first frame Tom loses a life (`$00B0` goes down; the stage is `$00B2`) before `UNTIL`.
 *   node --experimental-strip-types --no-warnings src/experiments/timing-try.ts <dma,…> <nmi,…> <lead,…>
 */
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { Run } from '../run.ts';

const list = (s: string | undefined, d: string) => (s ?? d).split(',');
const [dmas, nmis, leads] = [
  list(process.argv[2], '512'),
  list(process.argv[3], '0'),
  list(process.argv[4], '0'),
];
const UNTIL = Number(process.env.UNTIL ?? 8000);
const LIVES = 0xb0;

/** The timing a `timedRun` plays with; change it on the way (`timing-search.ts`). */
export type Timing = { dma: string; nmi: number };

export function timedRun(dma: string, nmi: number, lead: number, t: Timing = { dma, nmi }): Run {
  // `CONSOLE=1`: xrom-libs' own frame (no FCEUX clock, status or frame), nearer the console's.
  const console_ = process.env.CONSOLE === '1';
  if (console_) process.env.FCEUX_CLOCK = process.env.FCEUX_STATUS = '0';
  const m = new Machine(romFile());
  if (console_) {
    m.fceuxFrame = false;
    m.dmcStall = process.env.DMC_STALL === '1';
  }
  const mm = m as unknown as { clockFrame(f: number): void; nmiDelay: number; dmaCycles: number };
  const clock = mm.clockFrame.bind(m);
  mm.clockFrame = (f: number) => {
    clock(f);
    mm.nmiDelay += t.nmi;
  };
  {
    // 513 cycles, one more when the write lands on an odd cycle (`p`) or an even one (`q`): which
    // of this NES's cycles are the console's get cycles is not known.
    const nes = m.nes as unknown as { write(a: number, v: number): void };
    const write = nes.write.bind(m.nes);
    nes.write = (a: number, v: number) => {
      if (a === 0x4014)
        mm.dmaCycles =
          t.dma === 'p' || t.dma === 'q'
            ? 513 + ((m.nes.cpu.cycles + (t.dma === 'q' ? 1 : 0)) & 1)
            : Number(t.dma);
      write(a, v);
    };
  }
  // `PHASE=c`: the CPU starts c cycles later against the PPU (the two's alignment at power-on).
  m.nes.cpu.cycles += Number(process.env.PHASE ?? 0);
  const run = new Run(m);
  // `STALL=e`: the CPU loses e cycles a frame (fractions carried), taken at line 241: a frame's
  // length against the PPU, as NesHawk's may differ from this NES's by a fraction of a cycle.
  const stall = Number(process.env.STALL ?? 0);
  if (stall) {
    let owed = 0;
    const before = m.nes.beforeVblank!;
    m.nes.beforeVblank = () => {
      before();
      owed += stall;
      const whole = Math.trunc(owed);
      m.nes.cpu.cycles += whole;
      owed -= whole;
    };
  }
  const pads = run.pads as number[];
  const pads2 = run.pads2 as number[];
  if (lead > 0) {
    pads.unshift(...new Array(lead).fill(0));
    pads2.unshift(...new Array(lead).fill(0));
  } else if (lead < 0) {
    pads.splice(0, -lead);
    pads2.splice(0, -lead);
  }
  return run;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const lead of leads.map(Number))
    for (const dma of dmas)
      for (const nmi of nmis.map(Number)) {
        const run = timedRun(dma, nmi, lead);
        let lost = -1;
        let prev = 0;
        while (run.frame < UNTIL) {
          run.to(run.frame + 1);
          const lives = run.m.ram[LIVES];
          if (run.frame > 10 && lives < prev) {
            lost = run.frame;
            break;
          }
          prev = lives;
        }
        const stage = run.m.ram[0xb2];
        console.log(
          `lead ${lead} dma ${dma} nmi ${nmi}: ${lost < 0 ? `no life lost to ${UNTIL}` : `life lost at ${lost}`} (stage $00B2 = ${stage})`,
        );
      }
}
