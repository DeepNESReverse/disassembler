// §40: does the game still go from the title into level 1 when Start is pressed — the TAS's own pads on the built
// ROM, with the title's split and smoke hooked (as the script has them) and without: the frame the title goes
// and where the game is ($D1, the area) some frames on. The user saw the title flash on and on after Start.
//   [START_AT=1450] node --experimental-strip-types --no-warnings src/experiments/title-start.ts [to]
import { readFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { Run } from '../run.ts';
import { SCREENS } from '../screen/t2-screens.ts';
import { hookSplit, titleOn } from '../screen/title-split.ts';
import { hookTitleAnim, type Anim } from '../screen/title-anim.ts';

const to = Number(process.argv[2] ?? 1700);
const rom = new Uint8Array(readFileSync('out/t2-boss-screens.nes'));
const anim = JSON.parse(readFileSync('runs/edit-title/anim.json', 'utf8')) as Anim;
for (const hooked of [false, true]) {
  const m = new Machine(rom);
  if (hooked) { hookSplit(m, SCREENS.title.split!, SCREENS.title.banks); hookTitleAnim(m, anim); }
  const run = new Run(m);
  // START_AT=n: the pads off from 1012 (the title left alone) and Start held at n-n+5 (the smoke mid-exhale at ~1440).
  const startAt = Number(process.env.START_AT ?? 0);
  if (startAt) { for (let f = 1012; f < run.pads.length; f++) run.pads[f] = 0; for (let f = startAt; f < startAt + 5; f++) run.pads[f] = 8; }
  let on = false, gone = -1;
  for (let f = 900; f <= to; f++) { run.to(f); const t = titleOn(m.ram); if (on && !t && gone < 0) gone = f; on = t; }
  console.log(`${hooked ? 'hooked' : 'plain '}: title gone at ${gone}; at ${to}: $D1 ${m.ram[0xd1]}, $E0 ${m.ram[0xe0]}, banks ${m.ram[0xb1].toString(16)} ${m.ram[0xb2].toString(16)}`);
}
