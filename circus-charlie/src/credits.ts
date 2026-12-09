/**
 * Circus Charlie has no staff credits and no ending (game-kit/credits, ladder steps 1, 4): the only credit line is on the
 * title, "BY SOFT PRO" under the logo and "(C) 1986 KONAMI" over it. No credit word is in the ROM (sweep.txt). The TAS (klmz,
 * 5270M, 12 101 frames) is played on nes-explorer's core to its last frame, which is in stage 6, and the game is left alone
 * for 2 400 more frames: it simply plays on (the arcade loop of six stages) — there is no ending to reach.
 * The title (attract mode, 4 500 frames from power-on) is the same screen over and over, with demo plays between.
 *   node --experimental-strip-types --no-warnings src/credits.ts
 * → credits/credits.json, credits/page-1.png (the title), credits/end-screen.png (the game 2 400 frames after the TAS)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Core, parseRom } from '../libs/nes-explorer/src/core/core.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { romFile } from './rom.ts';

const FM2 = new URL('../fceux/klmz-circuscharlie.fm2', import.meta.url).pathname;
const bits = [128, 64, 32, 16, 8, 4, 2, 1];
const pads = readFileSync(FM2, 'utf8')
  .split('\n')
  .filter((l) => l.startsWith('|'))
  .map((l) => [...(l.split('|')[2] ?? '')].reduce((b, c, i) => (c !== '.' && c !== ' ' ? b | bits[i] : b), 0));

const make = () => {
  const core = new Core(parseRom(romFile()));
  core.render = true;
  return core;
};
const png = (core: Core) => encodePng(Uint32Array.from(core.screen, (i) => NES_RGB[i & 0x3f]) as unknown as number[], 256, 240, 1);

mkdirSync('credits', { recursive: true });
const title = make();
for (let f = 0; f < 120; f++) title.runFrame();
writeFileSync('credits/page-1.png', png(title));

const core = make();
for (const b of pads) {
  core.buttons = b;
  core.runFrame();
}
core.buttons = 0;
for (let k = 0; k < 2400; k++) core.runFrame();
writeFileSync('credits/end-screen.png', png(core));

const json = {
  game: 'circus-charlie',
  method: `title read by eye (frame 120); TAS played to its last frame (${pads.length}) and 2 400 frames on: the game plays on in stage 6, no ending; no credit word in the ROM`,
  trigger: { frames: 120 },
  read: 'by eye',
  pages: [{ frame: 120, png: 'page-1.png', lines: ['(C) 1986 KONAMI', 'CIRCUS CHARLIE', 'BY SOFT PRO', 'PLAY SELECT'] }],
  roles: [{ role: 'BY', names: ['SOFT PRO'] }],
  composer: null,
};
writeFileSync('credits/credits.json', JSON.stringify(json, null, 2) + '\n');
console.log(json.method);
