/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §10-§11) and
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
export const CHEATS: { id: string; name: string; pick?: string; needs?: string[]; note: string; genie?: string[]; ram?: { address: string; value: number }[] }[] = [
  { id: 'lives', name: 'Infinite lives', note: 'a life lost is not counted (Galoob’s code, §10)', genie: genie('infLives') },
  { id: 'lives-9', name: 'Start with 9 lives', note: 'a new game gives 8 more than the one in play (Galoob’s code, §10)', genie: genie('lives9') },
  { id: 'invincible', name: 'Invincibility', note: 'enemies touch Buster and nothing happens (VisitntX’s code, §10)', genie: genie('invincible') },
  { id: 'freeze-time', name: 'The clock stands', note: 'the time never runs down (VisitntX’s code, §10)', genie: genie('freezeTime') },
  { id: 'stage-select', name: 'Stage select', note: 'the title opens the stage select (nolberto82’s code, §10)', genie: genie('stageSelect') },
  { id: 'mega-jump', name: 'Mega jump', note: 'every character jumps higher (Retrocheats’ codes, §10)', genie: genie('megaJump') },
  { id: 'start-clears', name: 'Start completes the part', note: 'pausing ends the part as if its goal were reached (Abystus’s codes, §10)', genie: genie('startClears') },
  { id: 'heart', name: 'Always the heart', note: 'the heart that takes a hit for a life is always there (Helder’s RAM code `07E4:01`, §10)', ram: [{ address: '$07E4', value: 1 }] },
  { id: 'hamton-each', name: 'A life a carrot at Hamton’s', note: 'Hamton’s count gives a life for every carrot while 30 or more are left (Retrocheats’ codes, §10)', genie: genie('hamtonEach') },
  { id: 'carrots-stay', name: 'Carrots stay', note: 'a carrot is never taken: it counts again while Buster touches it (ours, §11)', genie: genie('carrotsStay') },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie ?? []).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Tiny Toon Adventures',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'tiny-toon-adventures/STATUS.md §10-§11, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + (c.genie?.length ?? 0), 0)} codes, ROM ${sha1}`);
}
