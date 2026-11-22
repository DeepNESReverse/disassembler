/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §10-§11)
 * and encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart:
 * every code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header): the codes are for the USA one.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { SETS } from './hack-sets.ts';
import { romFile } from './rom.ts';
import { ZONE_NAMES } from './level.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
export const CHEATS: { id: string; name: string; pick?: string; note: string; genie: string[] }[] = [
  { id: 'energy', name: 'Infinite energy', note: 'a hit never takes a heart away (Galoob’s code, §10)', genie: genie('energy') },
  { id: 'invincible', name: 'Invincible after the first hit', note: 'the blinking after a hit never ends: nothing hurts him again (VisitntX’s code, §10)', genie: genie('invincible') },
  { id: 'lives', name: 'Infinite lives', note: 'a life lost is not counted (Ramdemann’s code, §10)', genie: genie('lives') },
  { id: 'mega-jump', name: 'Mega-jump', pick: 'jump', note: 'a jump 2.2 times as high (Galoob’s code, §10)', genie: genie('megaJump') },
  { id: 'air-jump', name: 'Jump in midair', pick: 'jump', note: 'A in the air jumps again (Abystus’s codes, §10)', genie: genie('airJump') },
  { id: 'walls', name: 'Walk through walls', note: 'walls and crates no longer stop him (Mezmorize’s codes, §10)', genie: genie('walls') },
  { id: 'run-2', name: 'Runs faster', pick: 'run', note: '2.8 px a frame for 1.8 (§11)', genie: genie('run2') },
  { id: 'run-3', name: 'Runs twice as fast', pick: 'run', note: '3.8 px a frame for 1.8, the camera keeping up (§11)', genie: genie('run3') },
  { id: 'slow', name: 'Slow motion', note: 'the game runs at half speed (Mezmorize’s code, §10)', genie: genie('slow') },
  { id: 'no-enemies', name: 'No enemies', note: 'the zones’ lists place nothing: no enemies, no apples, no crates’ contents (Mezmorize’s code, §10)', genie: genie('noEnemies') },
  { id: 'boss-one-hit', name: 'Bosses fall at one hit', note: 'the boss’s hit count starts at 4 of 5 (Letzter_wunsch’s codes, §10)', genie: genie('bossOneHit') },
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `zone-${ZONE_NAMES[i + 1].toLowerCase()}`,
    name: `Start in zone ${ZONE_NAMES[i + 1]}`,
    pick: 'start',
    note: `a new game begins in zone ${ZONE_NAMES[i + 1]} (hybrid’s template, found again in the code, §7)`,
    genie: genie(`zone${i + 1}`),
  })),
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Chip ’n Dale Rescue Rangers',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'chip-n-dale-s-rescue-rangers/STATUS.md §10-§11, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
}
