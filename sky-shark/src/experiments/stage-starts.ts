/**
 * What a stage starts with when the game gets there by itself: our pad script, `$00BE` held at `$80`,
 * no shots, and on the frame the field starts to scroll again after each landing (and on stage 1's
 * first scroll) the camera `$0028:$0027`, the section `$005E`, the restart section `$005F`, the
 * palette `$0059` (current, the map's palette bytes set it, `$9FB8`) and `$0057` (the restart
 * palette the loader starts from), and `$0013`/`$0012`/`$0009`.
 *
 *   node --experimental-strip-types --no-warnings src/experiments/stage-starts.ts [--to 40200]
 *
 * visit.ts pokes these so a stage entered from power-on looks as it does in the game.
 */
import { Run } from '../../libs/kit/src/run.ts';
import { opt } from '../../libs/kit/src/experiments/args.ts';

const to = Number(opt('to') ?? 40200);
const run = new Run();
const m = run.m;
m.pins.set(0xbe, 0x80);
const r = m.ram;
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
let lastY = -1;
let stillFor = 0;
for (let f = 229; f <= to; f++) {
  run.to(f);
  const y = m.lineY[0];
  if (y !== lastY && lastY >= 0 && stillFor >= 50)
    console.log(
      `frame ${f}: stage ${r[0x61] + 1} camera $${h((r[0x28] << 8) | r[0x27], 4)} $5E ${h(r[0x5e])} $5F ${h(r[0x5f])} ` +
        `$59 ${h(r[0x59])} $57 ${h(r[0x57])} $13 ${h(r[0x13])} $12 ${h(r[0x12])} $09 ${h(r[0x09])}`,
    );
  stillFor = y === lastY ? stillFor + 1 : 0;
  lastY = y;
}
