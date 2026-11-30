/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §8) and
 * encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart: every
 * code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header): the codes are for the USA one.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { SETS, WORLD_OPERANDS } from './hack-sets.ts';
import { romFile } from './rom.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
const ram = (set: string) => (SETS[set].ram ?? []).map(([a, v]) => ({ address: `$${a.toString(16).toUpperCase().padStart(4, '0')}`, value: v }));
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const CHEATS: { id: string; name: string; pick?: string; needs?: string[]; note: string; genie?: string[]; ram?: { address: string; value: number }[] }[] = [
  { id: 'level-skip', name: 'B + Select skips the area', note: 'the known code (Almar’s Guides), §8', genie: genie('levelSkip') },
  { id: 'health', name: 'Infinite health', note: 'a hit takes nothing (Almar’s Guides), §8', genie: genie('health') },
  { id: 'health-ram', name: 'Infinite health (RAM)', note: 'the hero’s health `$0510` held full (Almar’s Guides), §8', ram: ram('healthRam') },
  { id: 'one-hit-kill', name: 'Enemies die on one hit', needs: ['health'], note: 'with infinite health, as its source says; alone it kills the hero too (Almar’s Guides), §8', genie: genie('oneHitKill') },
  { id: 'midair-jump', name: 'Jump in midair', note: 'A lifts the hero again in the air (Almar’s Guides), §8', genie: genie('midairJump') },
  { id: 'lives', name: 'Infinite lives', note: 'the lives `$0176` held at 9 (Almar’s Guides), §8', ram: ram('livesRam') },
  ...WORLD_OPERANDS.map(([name]) => ({
    id: `start-${slug(name)}`,
    name: `Start in ${name === 'The end' ? 'the end' : name === 'The unused room' ? 'the unused room' : name.toLowerCase()}`,
    pick: 'start',
    note: 'ours: the opening script’s area at `$9A23`, §8',
    genie: genie(`start-${name}`),
  })),
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie ?? []).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Menace Beach',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'menace-beach/STATUS.md §8, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + (c.genie?.length ?? 0), 0)} codes, ROM ${sha1}`);
}
