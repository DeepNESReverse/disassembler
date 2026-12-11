/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §10-§11)
 * and encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart:
 * every code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header; DuckTales has no CHR ROM): the
 * codes are for the USA one.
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
const PANEL_GROUPS = ['Scrooge', 'Other'];
const PANEL_GROUP_OF: Record<string, string> = {hp: 'Scrooge', lives: 'Scrooge', 'lives-9': 'Scrooge', 'pick:fast': 'Scrooge', 'pick:jump': 'Scrooge', 'air-jump': 'Scrooge', 'freeze-time': 'Other', slow: 'Other'};
const panel = <F extends { cheats: { id: string }[] }>(f: F) => ({
  ...f,
  groups: PANEL_GROUPS,
  cheats: f.cheats.map((c) => ({ ...c, group: PANEL_GROUP_OF[c.id] ?? PANEL_GROUP_OF[`pick:${(c as { pick?: string }).pick}`] })),
});

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
export const CHEATS: { id: string; name: string; pick?: string; needs?: string[]; note: string; genie: string[] }[] = [
  { id: 'hp', name: 'Infinite hit points', note: 'a hit never takes a dot of HP away (Galoob’s code, §10)', genie: genie('hp') },
  { id: 'lives', name: 'Infinite lives', note: 'a life lost is not counted (Galoob’s code, §10)', genie: genie('lives') },
  { id: 'lives-9', name: 'Start with 9 lives', note: 'a new game counts 8 lives in reserve for 2 (Galoob’s code, §10)', genie: genie('lives9') },
  { id: 'fast-2', name: 'Move 2× faster', pick: 'fast', note: '2.5 px a frame for 1.5 (nolberto82’s code, §10)', genie: genie('fast2') },
  { id: 'fast-4', name: 'Move 4× faster', pick: 'fast', note: 'about 4.5 px a frame for 1.5 (nolberto82’s code, §10)', genie: genie('fast4') },
  { id: 'jump-5', name: 'Higher jump', pick: 'jump', note: 'the jump starts at 5.BB px a frame for 4.BB: 83 px high for 59 (§11)', genie: genie('jump5') },
  { id: 'jump-6', name: 'Much higher jump', pick: 'jump', note: 'the jump starts at 6.BB px a frame: 108 px high for 59 (§11)', genie: genie('jump6') },
  { id: 'air-jump', name: 'Jump in midair', note: 'A in the air jumps again (nolberto82’s codes, §10)', genie: genie('airJump') },
  { id: 'freeze-time', name: 'Freeze the timer', note: 'the level’s time never runs down (Galoob’s code, §10)', genie: genie('freezeTime') },
  { id: 'slow', name: 'Slow motion', note: 'the game runs at half speed (Mezmorize’s code, §10)', genie: genie('slow') },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'DuckTales',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'ducktales/STATUS.md §10-§11, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(panel(file), null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
}
