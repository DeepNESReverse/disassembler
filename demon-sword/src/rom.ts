/**
 * Where the cartridge is read from — in place, never copied (game.json `rom`; `<SLUG>_ROM=` overrides
 * it). The kit's rom.ts, re-exported for the game's own modules (level.ts, render.ts, …).
 */
export { romFile, romPath } from '../libs/kit/src/rom.ts';
