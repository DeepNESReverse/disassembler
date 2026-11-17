/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/experiments/gg-try.ts SETS,
 * STATUS §11) and encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot
 * drift apart: every code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header): the codes are for the USA one.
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
const START = ['the trucks', 'the sewers', 'the forest', 'the train', 'the cave', 'the base'];
const cheats = [
  { id: 'immortal', name: 'Immortal', note: 'no blow takes any of his energy; time running out still kills (§11)', genie: genie('immortal') },
  { id: 'lives', name: 'Lives never run out', note: 'a life lost costs nothing (§11)', genie: genie('lives') },
  { id: 'time', name: 'The time stands still', note: 'the level’s clock never runs down (§11)', genie: genie('time') },
  // The weapon is read in six places (`$8268`, `$82AC`, `$F94F`, `$F99B`, `$FAAE`, `$FADA`): the cell held is FCEUX's own cheat.
  { id: 'nunchaku', name: 'The nunchaku from the start', pick: 'weapon', note: 'the weapon cell `$02A2` held at 1 (§11)', ram: [{ address: '$02A2', value: 1 }] },
  { id: 'knife', name: 'The knife from the start', pick: 'weapon', note: 'the weapon cell `$02A2` held at 2 (§11)', ram: [{ address: '$02A2', value: 2 }] },
  { id: 'one-blow', name: 'Every enemy falls to one blow', note: 'the bosses too: a blow always leaves no health (§11)', genie: genie('oneBlow') },
  ...START.map((place, i) => ({ id: `start-${i + 2}`, name: `Start on level ${i + 2} — ${place}`, pick: 'start', note: 'a new game begins there; the levels after it follow as in the game (§11)', genie: genie(`start${i + 1}`) })),
];

const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
const missing = cheats.flatMap((c) => c.genie ?? []).filter((code) => !doc.includes(code));
if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);

const file = {
  game: 'Bad Dudes',
  for: 'the USA cartridge',
  roms: [sha1],
  source: 'bad-dudes/STATUS.md §11, fceux/GAME-GENIE.md',
  cheats,
};
writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
console.log(`cheats.json: ${cheats.length} cheats, ${cheats.reduce((n, c) => n + (c.genie?.length ?? 0), 0)} codes, ROM ${sha1}`);
