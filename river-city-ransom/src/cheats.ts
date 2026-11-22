/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §9) and
 * encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart: every
 * code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header).
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { SETS, STARTS } from './hack-sets.ts';
import { romFile } from './rom.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
const by = (s: string) => (SETS[s].by === 'ours' ? 'ours' : `${SETS[s].by}’s code`);
export const CHEATS: { id: string; name: string; pick?: string; note: string; genie: string[] }[] = [
  ...STARTS.map(([id, area, place]) => ({
    id: `start-${id}`,
    name: `Start in ${place.replace(/^the /, '')}`,
    pick: 'start',
    note: `a new game begins in area ${area} (${place}), not at Cross Town High (${by(`start-${id}`)}, §9)`,
    genie: genie(`start-${id}`),
  })),
  { id: 'free', name: 'Free shopping', note: 'the price is never copied for the purchase: everything costs $0 (ours, §9)', genie: genie('free') },
  { id: 'money-100', name: 'Start with $100 extra', note: '$120.00 for $20.00 (Galoob’s code, §9)', genie: genie('money100') },
  { id: 'keep-money', name: 'Keep your money when you fall', note: 'no half taken at a defeat (megaman_exe’s code, §9)', genie: genie('keepMoney') },
  { id: 'coins-max', name: 'Coins worth the most', note: 'every beaten enemy pays the most (Whipon’s code, §9)', genie: genie('coinsMax') },
  { id: 'max-stats', name: 'Start with every stat at 99', pick: 'stats', note: 'the eight fighting stats (punch … will power) start at 99 for 15 (Whipon’s code, §9)', genie: genie('maxStats') },
  { id: 'double-stats', name: 'Start with every stat doubled', pick: 'stats', note: 'the eight fighting stats start at 30 for 15 (Galoob’s code, §9)', genie: genie('doubleStats') },
  { id: 'invincible', name: 'Invincible', note: 'blows do not take stamina (nolberto82’s code, §9)', genie: genie('invincible') },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = { game: 'River City Ransom', for: 'the USA cartridge', roms: [sha1], source: 'river-city-ransom/STATUS.md §9, fceux/GAME-GENIE.md', cheats: CHEATS };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
}
