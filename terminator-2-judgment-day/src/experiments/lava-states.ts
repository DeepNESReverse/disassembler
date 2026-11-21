// The steel mill's lava (level 5): the run's states saved to disk every STEP frames over the mill
// (34 248-42 823), so the lava's tries start from any of them at once (lava-try.ts).
//   node --experimental-strip-types --no-warnings src/experiments/lava-states.ts [from] [to] [step]
import { serialize, deserialize } from 'node:v8';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { saveState, loadState, type Machine } from '../machine.ts';

export const DIR = new URL('../../runs/lava-states/', import.meta.url).pathname;

const objectsOf = (m: Machine) => [m.nes, m.nes.cpu, m.nes.mapper, m.ppu];

export function writeState(run: Run, path: string) {
  const s = saveState(run.m, true);
  writeFileSync(path, serialize({ frame: run.frame, recs: objectsOf(run.m).map((o) => s.get(o)) }));
}

/** A Run put at a saved frame (its pads still the movie's). */
export function runAt(frame: number): Run {
  const run = new Run();
  const { frame: f, recs } = deserialize(readFileSync(`${DIR}${frame}.bin`));
  const objs = objectsOf(run.m);
  loadState(run.m, new Map(objs.map((o, i) => [o, recs[i]])));
  run.frame = f;
  run.m.nes.buttons = run.pads[f] ?? 0;
  return run;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [from = 34248, to = 42823, step = 250] = process.argv.slice(2).map(Number);
  mkdirSync(DIR, { recursive: true });
  const run = new Run();
  const t = Date.now();
  for (let f = from; f <= to; f += step) {
    run.to(f);
    writeState(run, `${DIR}${f}.bin`);
    const r = run.m.ram;
    console.log(`${f}: $D1 ${r[0xd1]} hp ${r[0x71b]} lives ${r[0x71c]}{((Date.now() - t) / 1000).toFixed(0)} s`);
  }
}
