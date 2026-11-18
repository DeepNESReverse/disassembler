/**
 * The known codes tried on the run (fceux/KNOWN-CODES.md, STATUS §8): from the first play frame of each
 * stage (`$0000` = 5), the pads scripted, the codes on or off, and what happens counted — lives lost
 * (`$0060`), phase changes (`$0000`: 5 play, 6 a life lost, 4 the card, 7 game over, 8 stage cleared),
 * and the cells that count down while playing (the bonus).
 *   node --experimental-strip-types --no-warnings src/experiments/known-try.ts <set> [script] [frames]
 * set: none | lives | time | immortal | all (comma-joined); script: idle | right | jump (Right + A every
 * 40 frames) | left.
 */
import { Core, parseRom, type CoreState } from '../../libs/nes-explorer/src/core/core.ts';
import { decode, gameGenie, type Code } from '../game-genie.ts';
import { readMovie } from '../movie.ts';
import { romFile } from '../rom.ts';

export const KNOWN: Record<string, string[]> = {
  lives: ['SXOKYZVG'],
  time: ['AOXKEPAI'],
  immortal: ['SZETEPSA', 'AEETSVZA', 'AAUNLPPA'],
};

const A = 0x01, RIGHT = 0x80, LEFT = 0x40;
export const SCRIPTS: Record<string, (t: number) => number> = {
  idle: () => 0,
  right: () => RIGHT,
  left: () => LEFT,
  jump: (t) => RIGHT | (t % 40 < 2 ? A : 0),
};

/** The run's state at the first play frame of each stage (1-5), and the movie frame it is. */
export function stageStarts(): { stage: number; frame: number; state: CoreState }[] {
  const movie = readMovie();
  const core = new Core(parseRom(romFile()));
  const out: { stage: number; frame: number; state: CoreState }[] = [];
  for (const f of movie) {
    core.buttons = f.buttons;
    core.runFrame();
    const stage = core.ram[0x63];
    if (core.ram[0x00] === 5 && stage >= 1 && stage <= 5 && !out.some((s) => s.stage === stage))
      out.push({ stage, frame: f.frame, state: core.save() });
  }
  return out;
}

export function trial(state: CoreState, codes: Code[], pad: (t: number) => number, frames: number) {
  const core = new Core(parseRom(romFile()));
  core.load(state);
  gameGenie(core, codes);
  const lives0 = core.ram[0x60];
  let lost = 0, phase = core.ram[0x00];
  const phases: string[] = [];
  let maxCamera = 0;
  for (let t = 0; t < frames; t++) {
    const before = core.ram[0x60];
    core.buttons = pad(t);
    core.runFrame();
    if (core.ram[0x60] < before) lost++;
    if (core.ram[0x00] !== phase) {
      phase = core.ram[0x00];
      if (phases.length < 12) phases.push(`${t}:${phase}`);
    }
    maxCamera = Math.max(maxCamera, core.ram[0x6b] * 256 + core.ram[0x6a]);
  }
  return { lives0, lives: core.ram[0x60], lost, phases, maxCamera, stage: core.ram[0x63], core };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sets = (process.argv[2] ?? 'none').split(',');
  const codes = sets.flatMap((s) => (s === 'none' ? [] : s === 'all' ? Object.values(KNOWN).flat() : KNOWN[s])).map(decode);
  const script = process.argv[3] ?? 'right';
  const frames = Number(process.argv[4] ?? 1500);
  for (const s of stageStarts()) {
    const r = trial(s.state, codes, SCRIPTS[script], frames);
    console.log(
      `stage ${s.stage} (run frame ${s.frame}), ${script} ${frames}: lives ${r.lives0}→${r.lives}, lost ${r.lost}, camera to ${r.maxCamera}, stage now ${r.stage}, phases ${r.phases.join(' ')}`,
    );
  }
}
