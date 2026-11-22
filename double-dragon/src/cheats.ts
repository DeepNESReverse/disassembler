/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §9-§10) and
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
const ram = (set: string) =>
  (SETS[set].ram ?? []).map(([a, v]) => ({ address: `$${a.toString(16).toUpperCase().padStart(4, '0')}`, value: v }));

export const CHEATS: {
  id: string;
  name: string;
  pick?: string;
  note: string;
  genie?: string[];
  ram?: { address: string; value: number }[];
}[] = [
  { id: 'energy', name: 'Infinite energy', note: 'a blow never takes Billy’s energy (rimsky82’s code, §9)', genie: genie('energy') },
  { id: 'invincible', name: 'Invincible', note: 'a blow neither hurts nor knocks Billy back (MasterGrand’s code, §9)', genie: genie('invincible') },
  { id: 'lives', name: 'Infinite lives', note: 'a life lost is not counted (rimsky82’s code, §9)', genie: genie('lives') },
  { id: 'time', name: 'Infinite time', note: 'the clock stays (rimsky82’s code, §9)', genie: genie('time') },
  { id: 'hearts-quick', name: 'Hearts very quickly', pick: 'hearts', note: 'the experience’s hundreds count down past 0 (Tony Hedstrom’s code, §9)', genie: genie('heartsQuick') },
  { id: 'heart-each-hit', name: 'A heart every hit', pick: 'hearts', note: 'every scoring hit gives a heart (drgonzo7’s code, §9)', genie: genie('heartEachHit') },
  { id: 'hearts-7', name: 'Seven hearts', pick: 'hearts', note: 'all seven hearts and every move they open (held RAM $40 = 6; ours after Phil The Hammer’s, §10)', ram: ram('hearts7') },
  { id: 'higher-jump', name: 'Higher jump', note: 'two bytes of the jump’s tables 8 → 14 (Retrocheats’ code, §9)', genie: genie('higherJump') },
  { id: 'mission-2', name: 'Start at mission 2', pick: 'mission', note: 'a new game at mission 2, its first area (ours after gedowski’s, §10)', genie: genie('mission2') },
  { id: 'mission-3', name: 'Start at mission 3', pick: 'mission', note: 'a new game at mission 3, its first area (ours after gedowski’s, §10)', genie: genie('mission3') },
  { id: 'mission-4', name: 'Start at mission 4', pick: 'mission', note: 'a new game at mission 4, its first area (ours after gedowski’s, §10)', genie: genie('mission4') },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie ?? []).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Double Dragon',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'double-dragon/STATUS.md §9-§10, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + (c.genie?.length ?? 0), 0)} codes, ROM ${sha1}`);
}
