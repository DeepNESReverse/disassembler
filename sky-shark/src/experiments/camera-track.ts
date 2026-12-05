/**
 * The camera over the whole game: our pad script, `$00BE` held at `$80` (STATUS §2), no buttons after
 * the Start. A line whenever one of the stage-level cells changes — `$0061` (stage), `$005E`
 * (section), `$005F` (player 1's restart section), `$0012`/`$0013` (the section's tables), `$0009`
 * (its first CHR bank), `$00F2` — with the camera `$0028:$0027`, the map pointers `$0029-$002C`
 * and the field's first-line y (`m.lineY[0]`); `--every n` adds a line every n frames.
 *
 *   node --experimental-strip-types --no-warnings src/experiments/camera-track.ts [--to 56000] [--every 0]
 *
 * Shows where each stage starts and ends on the camera and whether the scroll stops.
 */
import { Run } from '../../libs/kit/src/run.ts';
import { opt } from '../../libs/kit/src/experiments/args.ts';

const to = Number(opt('to') ?? 56000);
const every = Number(opt('every') ?? 0);
const run = new Run();
const m = run.m;
m.pins.set(0xbe, 0x80);
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const watch = [0x61, 0x5e, 0x5f, 0x12, 0x13, 0x09, 0xf2];
let last = '';
let lastY = -1;
let stillSince = 0;
for (let f = 200; f <= to; f++) {
  run.to(f);
  const r = m.ram;
  const key = watch.map((a) => h(r[a])).join(' ');
  const y = m.lineY[0];
  if (y !== lastY) {
    if (f - stillSince > 120 && lastY >= 0) console.log(`  frame ${stillSince}-${f - 1}: the field stood still (y ${lastY})`);
    stillSince = f;
    lastY = y;
  }
  if (key !== last || (every && f % every === 0)) {
    const cam = (r[0x28] << 8) | r[0x27];
    console.log(`frame ${f}: 61 5E 5F 12 13 09 F2 = ${key}  camera $${h(cam, 4)}  29-2C ${h(r[0x29])} ${h(r[0x2a])} ${h(r[0x2b])} ${h(r[0x2c])}  y ${y}`);
    last = key;
  }
}
