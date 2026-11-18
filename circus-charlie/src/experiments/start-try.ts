/**
 * Start on stage n: a new game copies `$FFF6-$FFF9` into `$60-$63` (`$C578`, the only reader over the
 * run: addr-reads.ts) — lives 4, the stage shown 1, `$62` 2, the stage 1. `$FFF7` and `$FFF9` -> n.
 * From power-on, the movie's own title presses (to frame 12), then nothing: the stage `$0063` and the
 * stage shown `$0061` on the first play frame, and the frame (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/experiments/start-try.ts
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { encode, gameGenie, type Code } from '../game-genie.ts';
import { readMovie } from '../movie.ts';
import { romFile } from '../rom.ts';

export const startCodes = (n: number): Code[] => [
  { address: 0xfff7, value: n, compare: 1 },
  { address: 0xfff9, value: n, compare: 1 },
];

const movie = readMovie();
for (let n = 1; n <= 5; n++) {
  const core = new Core(parseRom(romFile()));
  if (n > 1) gameGenie(core, startCodes(n));
  let at = -1;
  for (let f = 0; f < 600; f++) {
    core.buttons = f < 12 ? movie[f].buttons : 0;
    core.runFrame();
    if (at < 0 && core.ram[0x00] === 5) at = f + 1;
  }
  console.log(`n ${n}: ${n > 1 ? startCodes(n).map(encode).join(' ') : '(no codes)'}  play from frame ${at}, stage $63 ${core.ram[0x63]}, shown $61 ${core.ram[0x61]}, $64 ${core.ram[0x64]}, lives ${core.ram[0x60]}`);
}
