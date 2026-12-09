/**
 * Demon Sword has no staff credits (game-kit/credits, ladder steps 2-3): its ending plays by the game's own code,
 * started with one poke, and it ends with the kanji 完 and the TAITO logo, then the title again. No names.
 *
 * The stage loop is at `$DE63-$DE71` (`LDA $44 / BPL` — `$44` bit 7 set leaves it); `$DE7F-$DE83` then dispatches
 * on `$44 & 7` through the table at `$DE86` ($DE96 stage clear for 0/1, $DED0/$DED7/$DEEC deaths, `$DF1A` for 5 =
 * the ending: script `$5A` via `$E4E2`, after the stage clear's `CMP #$06` on the stage `$57`). So: in stage 1, at the
 * first pass through `$DE6F` after frame 500, `$44 = $85`. The boss castle's fall, the night and the dawn over the
 * hills follow by themselves (about 3 000 frames), then 完 (about 5 500-5 900) and the TAITO logo.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json and credits/end-screen.png (evidence, not a credits page)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../libs/kit/src/run.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';

const run = new Run();
const m = run.m;
let poked = -1;
m.hooks.exec = (pc) => {
  if (poked < 0 && run.frame >= 500 && pc === 0xde6f) {
    poked = run.frame;
    m.ram[0x44] = 0x85;
  }
};
mkdirSync('credits', { recursive: true });
const WATCH = 14000;
for (let f = 0; f < WATCH; f++) {
  run.to(f);
  if (f === 5800) writeFileSync('credits/end-screen.png', encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
}
const json = {
  game: 'demon-sword',
  none: true,
  method: `poke $44 = $85 at the stage loop ($DE6F, frame ${poked}) → dispatch entry 5 = the ending ($DF1A, script $5A); watched ${WATCH} frames: castle falls, night, dawn, the kanji 完 and the TAITO logo, then the title; no staff roll; no credit word in the ROM`,
  trigger: { pokes: [{ address: '$44', value: '$85', at: 'exec $DE6F after frame 500' }], frames: WATCH, pokedOnFrame: poked },
  read: 'by eye',
  endScreen: ['完', 'TAITO'],
  pages: [],
  roles: [],
  composer: null,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(json.method);
