/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §8) and
 * encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart: every
 * code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header): the codes are for USA Rev 1.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { SETS } from './hack-sets.ts';
import { romFile } from './rom.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const MISSION_NAMES = ['', 'the city', 'at the heliport', 'battle in the chopper', 'undersea base', 'forest of death', 'mansion of terror', 'trap room', 'the double illusion', 'final confrontation'];
const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
export const CHEATS: { id: string; name: string; pick?: string; note: string; genie: string[] }[] = [
  { id: 'lives', name: 'Infinite lives', note: 'no life is taken for energy gone, a fall or water (Mezmorize’s and Galoob’s codes, §8)', genie: genie('lives') },
  { id: 'lives-8', name: 'Start with 8 lives', note: '8 for 4 (Galoob’s code, §8)', genie: genie('lives8') },
  { id: 'invulnerable', name: 'Invulnerable', note: 'Billy’s energy never drops (Mezmorize’s code, §8)', genie: genie('invulnerable') },
  { id: 'health', name: 'Infinite health', note: 'the energy bar stays full (Ramdemann’s codes, §8)', genie: genie('health') },
  { id: 'one-hit', name: 'One hit kills', note: 'the enemies are born with 1 energy for 17 (nolberto82’s codes, §8)', genie: genie('oneHit') },
  { id: 'far-jump', name: 'Jump much further', note: '4 px a frame across for 2 (BigBossman’s code, §8)', genie: genie('farJump') },
  { id: 'supreme', name: 'Supreme Master without the menu', note: 'the difficulty starts at Supreme Master, the one with mission 9 (§8)', genie: genie('supreme') },
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `mission-${i + 2}`,
    name: `Start on mission ${i + 2}`,
    pick: 'start',
    note: `a new game begins on mission ${i + 2}, ${MISSION_NAMES[i + 2]} (${SETS[`mission${i + 2}`].by === 'ours' ? 'ours' : `${SETS[`mission${i + 2}`].by}’s code`}, §8)`,
    genie: genie(`mission${i + 2}`),
  })),
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Double Dragon II: The Revenge',
    for: 'the USA cartridge, Rev 1',
    roms: [sha1],
    source: 'double-dragon-2/STATUS.md §8, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
}
