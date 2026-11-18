/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/hack-sets.ts, STATUS §8) and
 * encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot drift apart: every
 * code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header): the codes are for the Japanese one.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { SETS } from './hack-sets.ts';
import { romFile } from './rom.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s].codes).map(encode);
const STAGES = ['', '', 'the tightrope', 'the balls', 'the horse', 'the trapeze'];
export const cheats: { id: string; name: string; pick?: string; note: string; genie: string[] }[] = [
  { id: 'lives', name: 'Lives never run out', note: 'a life lost leaves the lives as they were — a known code, checked (§8)', genie: genie('lives') },
  { id: 'immortal', name: 'No hit kills', note: 'the fire rings and pots, the monkeys, the balls and the obstacles pass through Charlie; a fall still kills — a known code, checked (§8)', genie: genie('immortal') },
  { id: 'time', name: 'The bonus never counts down', note: 'the bonus stays where it is, so time never runs out — a known code, checked (§8)', genie: genie('time') },
  { id: 'jump-high', name: 'Jumps higher', note: '×1.7 on stages 1, 3 and 4: 86-92 px up for 51-54 (§8)', genie: genie('jumpHigh') },
  ...[2, 3, 4, 5].map((n) => ({ id: `stage-${n}`, name: `Start on stage ${n}`, pick: 'start', note: `a new game begins with ${STAGES[n]} (§8)`, genie: genie(`stage${n}`) })),
];

const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
const missing = cheats.flatMap((c) => c.genie).filter((code) => !doc.includes(code));
if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(
    'cheats.json',
    JSON.stringify({ game: 'Circus Charlie', for: 'the Japanese cartridge', roms: [sha1], source: 'circus-charlie/STATUS.md §8, fceux/GAME-GENIE.md, fceux/KNOWN-CODES.md', cheats }, null, 2) + '\n',
  );
  console.log(`cheats.json: ${cheats.length} cheats, ${cheats.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
}
