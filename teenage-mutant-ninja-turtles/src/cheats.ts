/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §9-§10)
 * and encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart:
 * every code written must be in GAME-GENIE.md, or this fails.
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
export const CHEATS: { id: string; name: string; pick?: string; note: string; genie?: string[]; ram?: { address: string; value: number }[] }[] = [
  { id: 'no-damage', name: 'Don’t take most damage', note: 'a hit takes nothing from the turtle’s health (Galoob’s code, §9)', genie: genie('noDamage') },
  { id: 'one-hit', name: 'Enemies die at one hit', note: 'the first hit ends any enemy (Abystus’s code, §9)', genie: genie('oneHit') },
  { id: 'frozen', name: 'Enemies frozen', note: 'enemies and their shots stand where they are (Mezmorize’s code, §9)', genie: genie('frozen') },
  { id: 'missiles-20', name: '20 missiles a pick-up', note: 'the Party Wagon’s missiles: 20 for 10 (Galoob’s code, §9)', genie: genie('missiles20') },
  { id: 'rope-2', name: 'Double rope', note: 'a rope pick-up gives 6 for 3 (Galoob’s code, §9)', genie: genie('rope2') },
  { id: 'rope-keep', name: 'Never lose rope', note: 'a rope used is not counted (Galoob’s code, §9)', genie: genie('ropeKeep') },
  { id: 'sub-weapons', name: 'Infinite sub-weapons', note: 'a shuriken, boomerang or scroll thrown is not counted (Ramdemann’s codes, §9)', genie: genie('subWeapons') },
  { id: 'weapons-50', name: '50 weapons a pick-up', note: 'a new kind of weapon comes with 50 (Galoob’s code; the same kind again adds 20, §9)', genie: genie('weapons50') },
  { id: 'dam-time', name: 'Infinite time underwater', note: 'the dam’s clock stands (Ramdemann’s code, §9)', genie: genie('damTime') },
  { id: 'one-bomb', name: 'One bomb in the dam', note: 'the first bomb defused counts for all eight (Ramdemann’s code, §9)', genie: genie('oneBomb') },
  { id: 'shredder', name: 'Shredder does nothing', note: 'the last fight’s Shredder stands still (Ramdemann’s code, §9)', genie: genie('shredder') },
  { id: 'walk-3', name: 'Walks faster', pick: 'walk', note: '3.25 px a frame for 2.25 in the interiors (§10)', genie: genie('walk3') },
  { id: 'walk-4', name: 'Walks twice as fast', pick: 'walk', note: '4.25 px a frame for 2.25 in the interiors (§10)', genie: genie('walk4') },
  ...[1, 2, 3, 4, 5, 6].map((a) => ({
    id: `area-${a}`,
    name: `Area ${a}`,
    pick: 'area',
    note: `the area held at ${a} (Rune’s RAM code \`0048:0${a - 1}\`): a new game starts there and every area cleared starts it again (§9)`,
    ram: [{ address: '$0048', value: a - 1 }],
  })),
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie ?? []).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Teenage Mutant Ninja Turtles',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'teenage-mutant-ninja-turtles/STATUS.md §9-§10, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + (c.genie?.length ?? 0), 0)} codes, ROM ${sha1}`);
}
