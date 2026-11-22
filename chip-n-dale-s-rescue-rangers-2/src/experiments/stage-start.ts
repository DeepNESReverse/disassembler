/**
 * Start any stage from the title: a new game sets the branch bits `$E4`, the scene `$71` and the
 * stage `$72` from one `LDA #$00` at `$F580` (`$F580-$F586`, STATUS §11); the Game Genie value at
 * `$F581` (compare `$00`) is the stage. The run's pads play up to movie frame `PADS` (default 240:
 * past the title's Start and the player select), then Start is tapped every 64 frames (to pass the
 * story scenes) and nothing else is pressed. Each area header loaded is printed, and the frame `after`
 * frames on is written to runs/stage-start/<n>.png.
 *   node --experimental-strip-types --no-warnings src/experiments/stage-start.ts <stage 0-8> … [--after 900]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { encode, gameGenie } from '../game-genie.ts';

const args = process.argv.slice(2);
const after = args.includes('--after') ? Number(args[args.indexOf('--after') + 1]) : 900;
const stages = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--after').map(Number);
const PADS = Number(process.env.PADS ?? 240);
mkdirSync('runs/stage-start', { recursive: true });

/** A Run from the power-on with stage `n` (0-8) started from the title, and the headers it loads. */
export function startStage(n: number, tapStart = true): { run: Run; loads: { frame: number; header: number }[]; play: number } {
  // A first pass finds the frame the stage's first area loads; Start is tapped only before it (a tap
  // in play would pause the game).
  let until = Infinity;
  if (!tapStart) {
    const dry = startStage(n, true);
    const first = () => dry.loads.find((l) => l.header >= 0xb9b5 && l.header < 0xbd07);
    while (!first() && dry.run.frame < 3000) dry.run.to(dry.run.frame + 50);
    until = first()?.frame ?? 0;
  }
  const run = new Run();
  gameGenie(run.m, [{ address: 0xf581, value: n, compare: 0 }]);
  for (let f = PADS + 1; f < run.pads.length; f++) run.pads[f - 1] = f % 64 === 0 && f < until - 8 ? 8 : 0;
  const loads: { frame: number; header: number }[] = [];
  const cpu = run.m.nes.cpu as unknown as { a: number; y: number };
  const exec = run.m.hooks.exec;
  run.m.hooks.exec = (pc) => {
    exec?.(pc);
    if (pc === 0xd903) loads.push({ frame: run.frame + 1, header: cpu.a | (cpu.y << 8) });
  };
  return { run, loads, play: until };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const n of stages) {
    const { run, loads } = startStage(n);
    run.to(PADS + after);
    const r = run.m.ram;
    writeFileSync(`runs/stage-start/${n}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
    console.log(
      `stage ${n} (${encode({ address: 0xf581, value: n, compare: 0 })}): $40 ${r[0x40]} $72 ${r[0x72]} $73 ${r[0x73]} $E4 ${r[0xe4].toString(16)}; headers ${loads.map((l) => `${l.frame}:$${l.header.toString(16)}`).join(' ')}`,
    );
  }
}
