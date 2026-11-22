/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §10-§11)
 * and encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart:
 * every code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header; DuckTales 2 has no CHR ROM): the
 * codes are for the USA one.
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
export const CHEATS: { id: string; name: string; pick?: string; needs?: string[]; note: string; genie: string[] }[] = [
  { id: 'energy', name: 'Infinite energy', note: 'a hit takes nothing off the energy (VisitntX’s code, §10)', genie: genie('energy') },
  { id: 'damage-less', name: 'Take less damage', pick: 'damage', note: 'half a dot a hit (Galoob’s code, §10)', genie: genie('dmgLess') },
  { id: 'damage-little', name: 'Take very little damage', pick: 'damage', note: 'a quarter of a dot a hit (Galoob’s code, §10)', genie: genie('dmgLittle') },
  { id: 'damage-more', name: 'Take more damage', pick: 'damage', note: 'two dots a hit (Galoob’s code, §10)', genie: genie('dmgMore') },
  { id: 'invincible', name: 'Invincibility', note: 'the blink after a hit never ends: nothing hurts (VisitntX’s code, §10)', genie: genie('invincible') },
  { id: 'lives', name: 'Infinite lives', note: 'a life lost is not counted (VisitntX’s code, §10)', genie: genie('lives') },
  { id: 'lives-9', name: 'Start with 9 lives', note: 'a new game counts 8 in reserve for 2 (Galoob’s code, §10)', genie: genie('lives9') },
  { id: 'energy-full', name: 'Start with full energy', note: 'five dots from the start for three (Galoob’s code, §10)', genie: genie('energyFull') },
  { id: 'moon-jump', name: 'Moon jump', note: 'a second press goes on rising (Cyperium’s code, §10)', genie: genie('moonJump') },
  { id: 'roof', name: 'Jump through the roof', note: 'higher jumps (Cyperium’s code, §10)', genie: genie('roof') },
  { id: 'air-jump', name: 'Jump in midair', note: 'A in the air jumps again (nolberto82’s codes, §10)', genie: genie('airJump') },
  { id: 'all-pieces', name: 'All seven map pieces', note: 'the new game starts with every piece of the treasure map (§11)', genie: genie('allPieces') },
  { id: 'show-hidden', name: 'Hidden treasures show at once', note: 'the diamonds and chests hidden in the levels come out without a strike (§11)', genie: genie('showHidden') },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'DuckTales 2',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'ducktales-2/STATUS.md §10-§11, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
}
