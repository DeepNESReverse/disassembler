/**
 * The slow bike ridden round everything (the level 2 short): the slow bike's code on before the level
 * loads (its least speed is set once at the start, STATUS §33), no no-clip, and pads found by a search
 * with backtracking — every `STEP` frames none, left or right (left takes the lane `$0749` down a
 * point a frame, right up) — so that no frame loses energy (`$071B`), no gate kills (`$BF7C`, bank 1),
 * no crash at speed (`$D042` #$80) and the T-1000's truck never reaches the bike (`$9707`).
 * Out: runs/bike-dodge.json — `{ from, to, pads }` (pads[k] for frame from + k).
 *   node --experimental-strip-types --no-warnings src/experiments/bike-dodge.ts [from] [to]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Cheats, type CheatFile } from '../../../alien-3/src/play/cheats.ts';
import { loadState, saveState, type State } from '../machine.ts';
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 9450);
const to = Number(process.argv[3] ?? 10000);
const STEP = 6;
const CHOICES = [0, 64, 128];
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const run = new Run();
const m = run.m;
run.to(9100);
new Cheats(m as never).set(file.cheats.filter((c) => c.id === 'bike-slow'));
for (let f = 9200; f <= to + 10; f++) run.pads[f] = 0;
run.to(from);

let bad = false;
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc === 0x9707) bad = true;
  else if (pc === 0xbf7c && m.nes.mapper.bankAt(0xa000) === 1) bad = true;
  else if (pc === 0xd042 && m.cpu.a === 0x80) bad = true;
};

/** Run frames f+1 … f+n with `pad`: false at the first harm. */
function ride(f: number, n: number, pad: number) {
  const energy = m.ram[0x71b];
  for (let g = f + 1; g <= f + n; g++) {
    run.pads[g] = pad;
    run.to(g);
    if (bad || m.ram[0x71b] < energy || m.ram[0xd1] !== 1) return false;
  }
  return true;
}

const pads: number[] = [];
const stack: { state: State; frame: number; tried: number }[] = [{ state: saveState(m, true), frame: run.frame, tried: 0 }];
let tries = 0;
while (stack.length && from + pads.length < to) {
  const top = stack[stack.length - 1];
  if (top.tried >= CHOICES.length) {
    stack.pop();
    pads.splice(-STEP, STEP);
    continue;
  }
  const pad = CHOICES[top.tried++];
  loadState(m, top.state);
  run.frame = top.frame;
  bad = false;
  tries++;
  const at = from + pads.length;
  if (ride(at, STEP, pad)) {
    pads.push(...Array(STEP).fill(pad));
    stack.push({ state: saveState(m, true), frame: run.frame, tried: 0 });
    if (pads.length % 60 === 0) console.log(`${at + STEP}: lane ${m.ram[0x749]} (${tries} tries, depth ${stack.length})`);
  }
  if (tries > 200000) throw new Error('no way through');
}
if (!stack.length) throw new Error('no way through from the start');
mkdirSync('runs', { recursive: true });
writeFileSync('runs/bike-dodge.json', JSON.stringify({ from: from + 1, to: from + pads.length, pads }));
console.log(`runs/bike-dodge.json: ${pads.length} frames from ${from + 1}, ${tries} tries; presses ${pads.filter((p) => p).length}`);
