/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/experiments/gg-try.ts SETS,
 * STATUS §17-§24) and encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot
 * drift apart: every code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header): the codes are for the USA one —
 * the Europe and Japan cartridges differ in the banks they change (0, 1, 2, 15).
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { romFile } from './rom.ts';
import { SETS } from './experiments/gg-try.ts';

const rom = romFile();
const body = rom.subarray(16 + (rom[6] & 4 ? 512 : 0), 16 + (rom[6] & 4 ? 512 : 0) + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s]).map(encode);
const cheats = [
  { id: 'gun', name: 'A gun from the start', note: 'B always fires, never punches, on every level (§17)', genie: genie('gun') },
  { id: 'ammo', name: 'Rounds never run out', genie: genie('ammo') },
  { id: 'pose-big', name: 'Holding Cyberdyne’s big gun', pick: 'pose', needs: ['gun'], genie: genie('pose1') },
  { id: 'pose-bar', name: 'Holding the bar’s gun', pick: 'pose', needs: ['gun'], genie: genie('pose2') },
  { id: 'level-1', name: 'Level 1’s enemies die of one shot', note: 'there the game has no gun: its enemies only ever feel a fist (§18, §19, §25)', needs: ['gun'], genie: genie('askShot', 'takeMark', 'oneBlow', 'vest') },
  { id: 'boss', name: 'The bar’s boss takes shots', note: 'a point of health a shot, seven kill it (§20)', needs: ['gun', 'level-1'], genie: genie('boss') },
  { id: 'biker', name: 'The biker on a motorbike dies of a shot', note: 'in the game he cannot be killed at all (§23, §24)', needs: ['gun'], genie: genie('biker') },
  { id: 'power', name: 'The strongest shot, five at once', note: 'Cyberdyne’s gun at full power (§19)', needs: ['gun'], genie: genie('power6') },
];

const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
const missing = cheats.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);

const file = {
  game: 'Terminator 2: Judgment Day',
  for: 'the USA cartridge',
  roms: [sha1],
  source: 'terminator-2-judgment-day/STATUS.md §17-§24, fceux/GAME-GENIE.md',
  cheats,
};
writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
console.log(`cheats.json: ${cheats.length} cheats, ${cheats.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
