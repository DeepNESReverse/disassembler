/**
 * Start any zone from the title: the game's start sets the zone with `$C60A LDA #$00 / STA $31`
 * (STATUS §7); the Game Genie value at `$C60B` (compare `$00`) is the zone to start. The run's pads
 * play up to movie frame 84 (the title's Start), then nothing is pressed; the frame `after` frames
 * on is written to runs/zone-start/<zone>.png with the zone cell, the camera cell and the sprite CHR.
 *   node --experimental-strip-types --no-warnings src/experiments/zone-start.ts <zone 0-10> … [--after 200]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';
import { encode, gameGenie } from '../game-genie.ts';
import { ZONE_NAMES } from '../level.ts';

const args = process.argv.slice(2);
const after = args.includes('--after') ? Number(args[args.indexOf('--after') + 1]) : 200;
const zones = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--after').map(Number);
mkdirSync('runs/zone-start', { recursive: true });

/** A Run from the power-on with zone `z` started from the title; pads after frame 84 left up. */
export function startZone(z: number): Run {
  const run = new Run();
  gameGenie(run.m, [{ address: 0xc60b, value: z, compare: 0 }]);
  for (let f = 85; f < run.pads.length; f++) run.pads[f] = 0;
  return run;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const z of zones) {
    const run = startZone(z);
    run.to(84 + after);
    const r = run.m.ram;
    writeFileSync(`runs/zone-start/${ZONE_NAMES[z] ?? z}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
    console.log(`zone ${ZONE_NAMES[z]} (${encode({ address: 0xc60b, value: z, compare: 0 })}): $31 ${r[0x31].toString(16)} $22 ${r[0x22].toString(16)} cleared ${r[0x38].toString(16)}/${r[0x39].toString(16)} hero x ${(r[0x500] << 8) | r[0x4f0]} y ${r[0x520] * 240 + r[0x510]}`);
  }
}
