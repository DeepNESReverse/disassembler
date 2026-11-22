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
  { id: 'invincible', name: 'Invincibility', note: 'a hit does nothing (VisitntX’s code, §10)', genie: genie('invincible') },
  { id: 'inf-health', name: 'Life never changes', note: 'life `$0702` is never stored: no hit takes it, no bowl adds (electric_jimi’s code, §10)', genie: genie('infHealth') },
  { id: 'less-damage', name: 'One hit, then no more', note: 'the first hit takes one point, the next nothing (Horacioatlanta’s six-letter code, §10)', genie: genie('lessDamage') },
  { id: 'inf-special', name: 'Special moves never run out', note: 'a special move’s use is not counted (Galoob’s code, §10)', genie: genie('infSpecial') },
  { id: 'tornado-9', name: 'Tornado Attack: 9 uses', pick: 'tornado', note: 'the Tornado Attack comes with 9 uses, not 7 (Galoob’s code, §10)', genie: genie('tornado9') },
  { id: 'spin360-9', name: '360° Spin Kick: 9 uses', pick: 'spin360', note: 'the 360° Spin Kick comes with 9 uses, not 7 (Galoob’s code, §10)', genie: genie('spin360x9') },
  { id: 'sky-9', name: 'Sky Attack: 9 uses', pick: 'sky', note: 'the Sky Attack comes with 9 uses, not 7 (Galoob’s code, §10)', genie: genie('sky9') },
  { id: 'orbs-3', name: 'Three jade orbs a pickup', note: 'an orb counts 3 (Letzter_wunsch’s code, §10)', genie: genie('orbs3') },
  { id: 'bowl-6', name: 'A bowl fills the life', pick: 'bowl', note: 'an energy bowl gives 6, not 2 (Galoob’s code, §10)', genie: genie('bowl6') },
  { id: 'midair-jump', name: 'Jump in midair', note: 'A jumps again in the air (nolberto82’s code, §10)', genie: genie('midairJump') },
  { id: 'hit-anywhere', name: 'Hit anywhere', note: 'a blow reaches an enemy wherever it is (nolberto82’s codes, §10)', genie: genie('hitAnywhere') },
  { id: 'no-boss-life', name: 'Bosses without life', note: 'the boss’s life read as 0: the next blow beats it (Rune’s RAM code `0039:00`, §10)', ram: [{ address: '$0039', value: 0 }] },
  { id: 'stage-2', name: 'Start at stage 2', pick: 'stage', note: 'a new game starts in area $0A (ours, §11)', genie: genie('stage2') },
  { id: 'stage-3', name: 'Start at stage 3', pick: 'stage', note: 'a new game starts in area $0E (ours, §11)', genie: genie('stage3') },
  { id: 'stage-4', name: 'Start at stage 4', pick: 'stage', note: 'a new game starts in area $11 (ours, §11)', genie: genie('stage4') },
  { id: 'stage-5', name: 'Start at stage 5', pick: 'stage', note: 'a new game starts in area $18 (ours, §11)', genie: genie('stage5') },
  { id: 'frog-sky', name: 'Every frog gives the Sky Attack', pick: 'frog', note: 'a kicked frog always drops the Sky Attack (ours, §11)', genie: genie('frogSky') },
  { id: 'frog-spin', name: 'Every frog gives the 360° Spin Kick', pick: 'frog', note: 'a kicked frog always drops the 360° Spin Kick (ours, §11)', genie: genie('frogSpin') },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie ?? []).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Jackie Chan’s Action Kung Fu',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'jackie-chan-s-action-kung-fu/STATUS.md §10-§11, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + (c.genie?.length ?? 0), 0)} codes, ROM ${sha1}`);
}
