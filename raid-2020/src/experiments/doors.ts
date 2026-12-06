/**
 * Which places of a level are doors: the hero (immortal, visit.ts) is put at screen x (and y) and Up is
 * held; any next scene written to `$0500` (or `$0589`, the end entries' next scene) is printed.
 *   node --experimental-strip-types --no-warnings src/experiments/doors.ts <scene> <x hex,…> [--y hex] [--camera px] [--hold 120] [--direct]
 * --direct: scene ≥ 7 is entered by writing it to `$0500` at the first `$CEEF` (no briefing).
 * --camera: the camera ($03E2/$03FC) is poked before the hero, the column streamer then redraws.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { intoLevel, camera } from '../visit.ts';
import { flag, opt, positional } from '../../libs/kit/src/experiments/args.ts';

const [s, xs] = positional();
const n = Number(s);
const hold = Number(opt('hold') ?? 120);
const y = opt('y') !== undefined ? parseInt(opt('y')!, 16) : -1;
const cam = opt('camera') !== undefined ? Number(opt('camera')) : -1;
for (const xh of xs.split(',')) {
  const x = parseInt(xh, 16);
  const run = intoLevel(n, { walk: false, direct: flag('direct') });
  const m = run.m;
  let f = 470;
  while (m.ram[0x501] !== n && f < 3000) run.to(++f);
  run.to(f + 30);
  if (cam >= 0) { m.ram[0x3e2] = cam >> 8; m.ram[0x3fc] = cam & 0xff; }
  let got = '';
  const was = m.ram[0x589];
  for (let k = 0; k < hold && !got; k++) {
    m.ram[0xb5] = x;
    if (y >= 0) m.ram[0xb6] = y;
    m.nes.buttons = 0x10; // Up
    run.to(f + 31 + k);
    if (m.ram[0x500] || m.ram[0x589] !== was) got = `frame +${k + 1}: $0500=${m.ram[0x500].toString(16)} $0589=${m.ram[0x589].toString(16)} $05A9=${m.ram[0x5a9].toString(16)} $05AA=${m.ram[0x5aa].toString(16)}`;
  }
  // After a door: where the camera goes (a teleport within the map: `$E4DC`, camera = `$05D2` + `$05A9` tiles).
  if (got && flag('follow')) {
    let last = -1;
    const end = run.frame + Number(opt('follow-frames') ?? 240);
    while (run.frame < end) {
      m.nes.buttons = 0;
      run.to(run.frame + 1);
      const c = camera(m.ram);
      if (c !== last) console.log(`  ${run.frame}: camera ${c} scene ${m.ram[0x501]} hero ${m.ram[0xb5].toString(16)},${m.ram[0xb6].toString(16)}`);
      last = c;
    }
    mkdirSync('runs/doors', { recursive: true });
    writeFileSync(`runs/doors/${n}-${xh}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
  console.log(`scene ${n} camera ${camera(m.ram)} hero x ${xh} y ${m.ram[0xb6].toString(16)}: ${got || 'nothing'}`);
}
