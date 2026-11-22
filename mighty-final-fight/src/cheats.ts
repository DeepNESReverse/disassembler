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

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
const ram = (set: string) => (SETS[set].ram ?? []).map(([a, v]) => ({ address: `$${a.toString(16).toUpperCase().padStart(4, '0')}`, value: v }));
const by = (set: string) => (SETS[set].by === 'ours' ? 'ours' : `${SETS[set].by}’s code`);
export const ROUND_NAMES = ['', 'Slum', 'Riverside', 'Old Town', 'Factory', 'Bay Area'];

export const CHEATS: { id: string; name: string; pick?: string; note: string; genie?: string[]; ram?: { address: string; value: number }[] }[] = [
  ...[2, 3, 4, 5].map((n) => ({ id: `round-${n}`, name: `Start on round ${n} — ${ROUND_NAMES[n]}`, pick: 'start', note: `a new game begins in round ${n}'s place (${by(`round${n}`)}, §8)`, genie: genie(`round${n}`) })),
  { id: 'invincible', name: 'Invincible', note: `blows do not reach the hero (${by('invincible')}, §8)`, genie: genie('invincible') },
  { id: 'health', name: 'Infinite health', note: `the energy never drops (${by('health')}, §8)`, genie: genie('health') },
  { id: 'lives', name: 'Infinite lives', note: `a life lost is not counted (${by('lives')}, §8)`, genie: genie('lives') },
  { id: 'one-hit', name: 'One hit kills', note: `an enemy falls to one blow (${by('oneHit')}, §8)`, genie: genie('oneHit') },
  { id: 'guy-strong', name: 'Guy is much stronger', note: `Guy's every blow takes 64 (${by('guyStrong')}, §8)`, genie: genie('guyStrong') },
  { id: 'exp-20', name: 'Experience 20 a blow', note: `every blow gives 20 experience (${by('exp20')}, §8)`, genie: genie('exp20') },
  { id: 'special-free', name: 'The special attack costs no energy', note: `A + B no longer takes energy (${by('specialFree')}, §8)`, genie: genie('specialFree') },
  { id: 'hit-anywhere', name: 'Hit anywhere', note: `blows land whatever the depth (${by('hitAnywhere')}, §8)`, genie: genie('hitAnywhere') },
  { id: 'max-level', name: 'Maximum level', note: `held RAM $006B = 5 (${by('maxLevel')}, §8)`, ram: ram('maxLevel') },
  { id: 'special-at-once', name: 'The special move from level 0', note: `B held + forward starts the character's special move at any level (${by('specialAtOnce')}, §8)`, genie: genie('specialAtOnce') },
  { id: 'level-per-blow', name: 'Every blow raises a level', note: `a blow that gives experience levels up, to the character's last level (${by('levelPerBlow')}, §8)`, genie: genie('levelPerBlow') },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie ?? []).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Mighty Final Fight',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'mighty-final-fight/STATUS.md §8, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + (c.genie?.length ?? 0), 0)} codes, ROM ${sha1}`);
}
