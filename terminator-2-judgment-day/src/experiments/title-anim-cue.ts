// §40: the smoke's cue over a game left alone (the built ROM, the split and the player hooked as the script has
// them): which frame of the animation shows as the title's steps ($E0) change — the cloud must be full as the
// title goes (98 → 100 on the first showing, 80 → 82 on the next), then THE STORY. Saves the PPU's picture on
// those frames as runs/anim-cue/<frame>.png.
//   node --experimental-strip-types --no-warnings src/experiments/title-anim-cue.ts [to]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { Run } from '../run.ts';
import { SCREENS } from '../screen/t2-screens.ts';
import { hookTitleSplit, titleOn } from '../screen/title-split.ts';
import { hookTitleAnim, leadOf, type Anim } from '../screen/title-anim.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const to = Number(process.argv[2] ?? 7000);
const anim = JSON.parse(readFileSync('runs/edit-title/anim.json', 'utf8')) as Anim;
const m = new Machine(new Uint8Array(readFileSync('out/t2-boss-screens.nes')));
hookTitleSplit(m, SCREENS.title.split!);
const st = hookTitleAnim(m, anim);
const run = new Run(m);
for (let f = 1012; f < Math.max(to, run.pads.length); f++) run.pads[f] = 0;
mkdirSync('runs/anim-cue', { recursive: true });
console.log(`lead ${leadOf(anim.timeline).lead}, full = frame ${anim.timeline[leadOf(anim.timeline).full][0]}`);
let e0 = -1, shown = -1, on = false;
for (let f = 900; f < to; f++) {
  run.to(f);
  const t = titleOn(m.ram);
  if (t !== on) { console.log(`${f}: title ${t ? 'on' : 'off'}`); on = t; }
  if (!t) continue;
  if (m.ram[0xe0] !== e0 || st.shown !== shown) {
    if (m.ram[0xe0] !== e0) {
      console.log(`${f}: $E0 ${m.ram[0xe0]}, anim frame ${st.shown}${st.log.length ? '  (' + st.log.splice(0).join(', ') + ')' : ''}`);
      if ([100, 82, 249].includes(m.ram[0xe0])) writeFileSync(`runs/anim-cue/${f}.png`, encodePng((m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels, 256, 240, 1));
    }
    e0 = m.ram[0xe0]; shown = st.shown;
  }
}
