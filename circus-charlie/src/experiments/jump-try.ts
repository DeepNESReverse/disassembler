/**
 * The jump's first speed (`$DBAA + 2·$64`, stages 1-4, read by `$DA45`) set to 4 (the game's), 5, 6, 7:
 * from each stage's first play frame, A pressed once, Charlie's Y (`$0073`) at take-off, at the top,
 * and where he is 120 frames on, and whether a life was lost (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/experiments/jump-try.ts
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { gameGenie, type Code } from '../game-genie.ts';
import { romFile } from '../rom.ts';
import { stageStarts } from './known-try.ts';

export const jumpCodes = (v: number): Code[] => [0xdbaa, 0xdbac, 0xdbae, 0xdbb0].map((address) => ({ address, value: v, compare: 4 }));

const starts = stageStarts().filter((s) => s.stage <= 4);
for (const v of [4, 5, 6, 7]) {
  const line: string[] = [];
  for (const s of starts) {
    const core = new Core(parseRom(romFile()));
    core.load(s.state);
    gameGenie(core, v === 4 ? [] : jumpCodes(v));
    // Wait 30 frames (the stage's first hazard is far), then A for 2 frames.
    let y0 = 0, top = 255, lost = false;
    for (let t = 0; t < 200; t++) {
      core.buttons = t >= 30 && t < 32 ? 0x01 : 0;
      core.runFrame();
      if (t === 30) y0 = core.ram[0x73];
      if (t > 30) top = Math.min(top, core.ram[0x73]);
      if (core.ram[0x00] === 6) lost = true;
    }
    line.push(`stage ${s.stage}: ${y0} → top ${top} (${y0 - top} px), after ${core.ram[0x73]}${lost ? ' LOST' : ''}`);
  }
  console.log(`speed ${v}: ${line.join('; ')}`);
}
