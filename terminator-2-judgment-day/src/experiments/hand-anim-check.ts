// §40: the stop-hand's finger on the headless NES as the boss script plays it — the built ROM, the hand's split,
// its colour zones sent through the NMI and the animation (once) hooked; the PPU's own picture a few frames into
// the screen (the fist) and later (the finger up), each compared with the converter's preview of that frame
// (runs/edit-hand/anim-0N/preview.png). Pictures to runs/hand-anim-check/.
//   node --experimental-strip-types --no-warnings src/experiments/hand-anim-check.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { Run } from '../run.ts';
import { SCREENS } from '../screen/t2-screens.ts';
import { hookSplit, screenOn } from '../screen/title-split.ts';
import { hookAnim, hookAttrOnce, type Anim } from '../screen/title-anim.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const s = SCREENS.hand;
const anim = JSON.parse(readFileSync('runs/edit-hand/anim.json', 'utf8')) as Anim;
const m = new Machine(new Uint8Array(readFileSync('out/t2-boss-screens.nes')));
// HOOKS=split,attr,anim (the default: all) — to tell which of them a fault comes from.
const hooks = (process.env.HOOKS ?? 'split,attr,anim').split(',');
if (hooks.includes('split')) hookSplit(m, s.split!, s.banks);
if (hooks.includes('attr')) hookAttrOnce(m, s.banks, JSON.parse(readFileSync('runs/edit-hand/attr.json', 'utf8')));
const st = hooks.includes('anim') ? hookAnim(m, anim, s.banks) : { shown: -1 };
const run = new Run(m);
for (let f = s.idleFrom; f < run.pads.length; f++) run.pads[f] = 0;
mkdirSync('runs/hand-anim-check', { recursive: true });
let first = -1;
const shots: [number, number][] = [];
for (let f = s.idleFrom - 10; f < s.idleFrom + 300; f++) {
  run.to(f);
  if (first < 0 && screenOn(m.ram, s.banks)) first = f;
  if (first < 0) continue;
  const k = f - first;
  if ([25, 50, 58, 65, 120].includes(k)) {
    writeFileSync(`runs/hand-anim-check/${k}.png`, encodePng((m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels, 256, 240, 1));
    shots.push([k, st.shown]);
  }
}
console.log(`screen on from ${first}; frames shown:`, shots.map(([k, n]) => `+${k}: ${n}`).join(', '));
