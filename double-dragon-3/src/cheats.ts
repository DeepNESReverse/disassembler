/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §8) and
 * encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart: every
 * code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header): the USA cartridge.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { SETS } from './hack-sets.ts';
import { romFile } from './rom.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

/** The areas (STATUS §2): the mission and what the area is. */
export const AREAS = [
  'America — the dojo',
  'America — the street and the building',
  'America — the warehouse',
  'China — the forest and the wall',
  'China — Chin’s room',
  'Japan — the white wall',
  'Japan — the house’s front',
  'Japan — Ranzou’s hall',
  'Italy — the Colosseum',
  'Italy — the hall of statues',
  'Egypt — the desert',
  'Egypt — inside the pyramid',
  'Egypt — the room of torches',
  'Egypt — the hall of golden statues',
  'Egypt — the throne room',
];
const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
const ram = (set: string) => (SETS[set].ram ?? []).map(([a, v]) => ({ address: `$${a.toString(16).toUpperCase().padStart(4, '0')}`, value: v }));
const by = (set: string) => (SETS[set].by === 'ours' ? 'ours' : `${SETS[set].by}’s code`);
const START: Record<number, string> = { 3: 'china', 5: 'japan', 8: 'italy', 10: 'egypt' };

export const CHEATS: { id: string; name: string; pick?: string; note: string; genie?: string[]; ram?: { address: string; value: number }[] }[] = [
  { id: 'invincible', name: 'Invincible', note: `the player’s energy never drops (${by('invincible')}, §8)`, genie: genie('invincible') },
  { id: 'health-255', name: 'Billy and Jimmy start with 255 energy', note: `255 for 84 (${by('health255')}, §8)`, genie: genie('health255') },
  { id: 'weapons-99', name: '99 special weapons', note: `Billy, Jimmy and Chin start with 99 uses of their weapon for 5 (${by('weapons99')}, §8)`, genie: genie('weapons99') },
  { id: 'specials', name: 'Special weapons never run out', note: `the nunchuks, the claw and the shuriken are not spent (${by('specials')}, §8)`, genie: genie('specials') },
  { id: 'enemies-die', name: 'Enemies die by themselves', note: `the enemies fall soon after they come (${by('enemiesDie')}, §8)`, genie: genie('enemiesDie') },
  { id: 'all-characters', name: 'Every character from the start', note: `Jimmy, Ranzou and Chin can be picked with Select at once (${by('allCharacters')}, §8)`, genie: genie('allCharacters') },
  { id: 'debug', name: 'The developers’ debug keys', note: `in the pause, Start held: A ends the area, B opens every character, Left fills the energy (${by('debug')}, §8)`, genie: genie('debug') },
  { id: 'claw-forever', name: 'Chin’s iron claw never runs out', note: 'held RAM $06E2 = 5 (ours, §8)', ram: ram('clawForever') },
  ...Array.from({ length: 14 }, (_, i) => {
    const area = i + 1;
    const set = START[area] ?? `area${area}`;
    return { id: `area-${area}`, name: `Start in ${AREAS[area]}`, pick: 'start', note: `a new game begins in area ${area} (${by(set)}, §8)`, genie: genie(set) };
  }),
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie ?? []).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Double Dragon III: The Sacred Stones',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'double-dragon-3/STATUS.md §8, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + (c.genie?.length ?? 0), 0)} codes, ROM ${sha1}`);
}
