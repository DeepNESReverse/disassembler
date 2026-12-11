/**
 * Play any entry of a stage's list (STATUS §4, §14): stage `s` (0-8) started from the title
 * (stage-start.ts), and the part `$73` set to `p` the first time `$D8B6` reads it for a play area — the game then
 * loads that entry as it would after the part before. Then `hold` (default none: Chip stands) is
 * pressed for the frames given, and a picture is written every `every` frames to
 * runs/part-visit/<s>-<p>-<frame>.png; each header loaded and each change of `$73`, `$72` is printed.
 *   node --experimental-strip-types --no-warnings src/experiments/part-visit.ts <stage> <part> [frames 900] [every 150] [hold R|L|A|RA…]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { startStage } from './stage-start.ts';
import { isPlayArea } from '../looks.ts';

const [s, p, frames = 900, every = 150] = process.argv.slice(2, 6).map(Number);
const hold = process.argv[6] ?? '';
const BIT: Record<string, number> = { A: 1, B: 2, s: 4, S: 8, U: 16, D: 32, L: 64, R: 128 };
const pad = [...hold].reduce((v, c) => v | (BIT[c] ?? 0), 0);
mkdirSync('runs/part-visit', { recursive: true });
const { run, loads, play } = startStage(s, false);
const m = run.m;
let set = false;
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  exec?.(pc);
  // The read that loads the stage's first area (the dry pass's frame; reads before it are the title's).
  if (pc === 0xd8b6 && !set && run.frame + 2 >= play) {
    set = true;
    m.ram[0x73] = p;
  }
};
// Up to the first area: no buttons after the title (stage-start's taps), then the held ones.
let first = 0;
while (!first && run.frame < 4000) {
  run.to(run.frame + 1);
  const l = loads.find((x) => isPlayArea(x.header) || x.header === 0xbd07);
  if (l && m.ram[0x40] === 4) first = run.frame;
}
for (let f = first; f < first + frames; f++) run.pads[f] = pad;
let k73 = m.ram[0x73];
let k72 = m.ram[0x72];
console.log(`stage ${s} part ${p}: play from ${first} (the dry pass: ${play}); headers ${loads.map((l) => `${l.frame}:$${l.header.toString(16)}`).join(' ')}`);
const seen = loads.length;
for (let f = first; f <= first + frames; f++) {
  run.to(f);
  const r = m.ram;
  if (r[0x73] !== k73 || r[0x72] !== k72) console.log(`  frame ${f}: $72 ${r[0x72]} $73 ${r[0x73]}`), (k73 = r[0x73]), (k72 = r[0x72]);
  if ((f - first) % every === 0) writeFileSync(`runs/part-visit/${s}-${p}-${f - first}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}
console.log(`  headers after: ${loads.slice(seen).map((l) => `${l.frame}:$${l.header.toString(16)}`).join(' ') || '-'}; $40 ${m.ram[0x40]}`);
