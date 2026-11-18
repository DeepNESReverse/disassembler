/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §12) and
 * encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart: every
 * code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header): the codes are for the USA one.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { SETS } from './hack-sets.ts';
import { romFile } from './rom.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
const hex4 = (a: number) => `$${a.toString(16).toUpperCase().padStart(4, '0')}`;
/** A set's held RAM cells (FCEUX's own cheats): the routine its codes call. */
const ram = (set: string) => (SETS[set].ram ?? []).map(([a, value]) => ({ address: hex4(a), value }));
const cheats: { id: string; name: string; pick?: string; note: string; genie: string[]; ram?: { address: string; value: number }[] }[] = [
  { id: 'immortal', name: 'Immortal', note: 'no hit takes efficiency from any part of him: head, torso, arms, legs (§12)', genie: genie('immortal') },
  { id: 'fuel', name: 'The jetpack’s fuel never runs out', note: 'level 3’s flight: A burns no fuel (§12)', genie: genie('fuel') },
  { id: 'weapons', name: 'Both weapons at their best', note: 'every level starts with the gun at 3 WAY and the missiles at BANG, as after two gold and two blue W (§12)', genie: genie('weapons') },
  { id: 'ammo', name: 'The weapons never run down', note: 'firing never drops RAPID, 3 WAY, HOMING or BANG a step (§12)', genie: genie('ammo') },
  { id: 'walk-fast', name: 'Walks faster', pick: 'walk', note: '×2: 2 px a frame, the camera keeping up, on every level he walks; a routine kept in the console’s RAM (§12)', genie: genie('walkFast'), ram: ram('walkFast') },
  { id: 'walk-faster', name: 'Walks much faster', pick: 'walk', note: '×3: 3 px a frame; a routine kept in the console’s RAM (§12)', genie: genie('walkFaster'), ram: ram('walkFaster') },
  { id: 'jump-high', name: 'Jumps higher', pick: 'height', note: '×1.4: 90 px up for 65 (§12)', genie: genie('jumpHigh') },
  { id: 'jump-higher', name: 'Jumps much higher', pick: 'height', note: '×1.8: 119 px — up to the park’s ledge (§12)', genie: genie('jumpHigher') },
  { id: 'jump-highest', name: 'Jumps to the top of the screen', pick: 'height', note: '×2.3: 152 px (§12)', genie: genie('jumpHighest') },
  { id: 'double-jump', name: 'Double jump', pick: 'height', note: 'A again in the air jumps once more, 65 px; Start still pauses; a routine in the cartridge’s empty bytes, 57 codes (§12)', genie: genie('doubleJump') },
  { id: 'hit-anywhere', name: 'Hit anywhere', pick: 'hit', note: 'every shot hits an enemy wherever it is on the screen (§12)', genie: genie('hitAnywhere') },
  { id: 'hit-all', name: 'One shot hits every enemy', pick: 'hit', note: 'every shot hits all the enemies on the screen at once (§12)', genie: genie('hitAll') },
  { id: 'one-hit', name: 'One hit kills', note: 'any hit of his kills (§12)', genie: genie('oneHit') },
  { id: 'start-2', name: 'Start on level 2', pick: 'start', note: 'a new game begins in the factory (§12)', genie: genie('level2') },
  { id: 'start-3', name: 'Start on level 3', pick: 'start', note: 'a new game begins with the jetpack’s flight (§12)', genie: genie('level3') },
  { id: 'start-4', name: 'Start on level 4', pick: 'start', note: 'a new game begins at the tank (§12)', genie: genie('level4') },
  { id: 'start-5', name: 'Start on level 5', pick: 'start', note: 'a new game begins in the last building (§12)', genie: genie('level5') },
];

const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
const missing = cheats.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
// Each held cell must be in GAME-GENIE.md too, as `07E0:A5`.
const cells = cheats.flatMap((c) => (c.ram ?? []).map((r) => `${r.address.slice(1)}:${r.value.toString(16).toUpperCase().padStart(2, '0')}`));
missing.push(...cells.filter((cell) => !doc.includes(cell)));
if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);

const file = {
  game: 'RoboCop 3',
  for: 'the USA cartridge',
  roms: [sha1],
  source: 'robocop-3/STATUS.md §12, fceux/GAME-GENIE.md',
  cheats,
};
writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
console.log(`cheats.json: ${cheats.length} cheats, ${cheats.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
