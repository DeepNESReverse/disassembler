/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §10-§11)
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
import { LEVELS } from './maps.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes ?? []).map(encode);
const stageName = (n: number) => LEVELS[n - 1].label.replace(/^Stage \d+ — /, '');
export const CHEATS: { id: string; name: string; pick?: string; note: string; genie: string[] }[] = [
  { id: 'energy', name: 'Infinite hearts', note: 'a hit never takes a heart away (Letzter_wunsch’s code, §10)', genie: genie('energyLda') },
  { id: 'invincible', name: 'Invincible', note: 'hits do no harm; pits and falls still do (Ugetab’s code, §10)', genie: genie('invincible') },
  { id: 'lives', name: 'Infinite lives', note: 'a life lost is not counted, whatever took it (Ramdemann’s codes, §10)', genie: genie('livesAll') },
  { id: 'high-jump', name: 'Jump twice as high', pick: 'jump', note: 'half the pull: 124 px for 67 (Cyperium’s code, §10)', genie: genie('highJump') },
  { id: 'air-jump', name: 'Jump in mid-air', pick: 'jump', note: 'A in the air jumps again (Cyperium’s codes, §10)', genie: genie('airJump') },
  { id: 'one-hit', name: 'One hit kills', note: 'every hit leaves nothing: enemies and bosses fall at once (Letzter_wunsch’s codes, §10)', genie: genie('oneHit') },
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `stage-${i + 2}`,
    name: `Start on stage ${i + 2}`,
    pick: 'start',
    note: `a new game begins with stage ${i + 2}, ${stageName(i + 2)} (ours, §11)`,
    genie: genie(`stage${i + 2}`),
  })),
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
  const missing = CHEATS.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  const file = {
    game: 'Chip ’n Dale Rescue Rangers 2',
    for: 'the USA cartridge',
    roms: [sha1],
    source: 'chip-n-dale-s-rescue-rangers-2/STATUS.md §10-§11, fceux/GAME-GENIE.md',
    cheats: CHEATS,
  };
  writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
  console.log(`cheats.json: ${CHEATS.length} cheats, ${CHEATS.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
} else void 0;
