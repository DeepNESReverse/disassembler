/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §10) and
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

/**
 * The players' panel (~/xrom-libs/player): each cheat's group — as src/hacks.ts groups them for
 * xrom.dev, a pick group's members by 'pick:<key>' — the groups' order.
 */
const PANEL_GROUPS = ['Darkwing', 'The bosses'];
const PANEL_GROUP_OF: Record<string, string> = {health: 'Darkwing', lives: 'Darkwing', 'lives-9': 'Darkwing', 'high-jump': 'Darkwing', 'boss-one-hit': 'The bosses'};
const panel = <F extends { cheats: { id: string }[] }>(f: F) => ({
  ...f,
  groups: PANEL_GROUPS,
  cheats: f.cheats.map((c) => ({ ...c, group: PANEL_GROUP_OF[c.id] ?? PANEL_GROUP_OF[`pick:${(c as { pick?: string }).pick}`] })),
});

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
export const CHEATS: { id: string; name: string; pick?: string; note: string; genie: string[] }[] = [
  { id: 'health', name: 'Infinite health', note: 'a hit never empties a quarter of the heart (VisitntX’s code, §10)', genie: genie('health') },
  { id: 'lives', name: 'Infinite lives', note: 'a life lost is not counted (Galoob’s code, §10)', genie: genie('lives') },
  { id: 'lives-9', name: 'Start with 9 lives', note: 'a new game’s lives digit `$78` for `$73` (Galoob’s code, §10)', genie: genie('lives9') },
  { id: 'high-jump', name: 'High jump', note: 'the jump’s first speed 6 for 4 (Letzter_wunsch’s code, §10)', genie: genie('highJump') },
  { id: 'boss-one-hit', name: 'One hit kills a boss', note: 'a boss falls at the first shot (Retrocheats’ code, §10)', genie: genie('bossOneHit') },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Darkwing Duck',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'darkwing-duck/STATUS.md §10, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(panel(file), null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
}
