/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Only what the experiments proved on our cartridge (STATUS §9-§10):
 * src/experiments/known-codes.ts (the health codes, each measured with and without),
 * src/experiments/genie-safety.ts (every Genie address read with its compare value in one bank only),
 * src/experiments/floor-select.ts (our floor select), src/sweep.ts (walking through walls).
 * Every code written must be in fceux/GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { romFile } from './rom.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

type Cheat = { id: string; name: string; note?: string; genie?: string[]; ram?: { address: string; value: number }[]; pick?: string; needs?: string[] };
const ram = (s: string) => s.split(/\s+/).map((c) => { const [a, v] = c.split(':'); return { address: '$' + a.toUpperCase(), value: parseInt(v, 16) }; });

const cheats: Cheat[] = [
  { id: 'immortal', name: 'Immortal', note: 'ours, after Galoob and Whipon: every write that lowers the health $AC made a read (guns, machine guns, punches, C4 and four more); 12 000 frames under fire, health 16', genie: ['SXEZTYSA', 'SXOZIYSA', 'SXXZLYSA', 'SXNZEZVG', 'SXEUUTSA', 'SZEVSPVG', 'SZKYNPVG', 'SXNYUGSA'] },
  { id: 'invincible-ram', name: 'Invincible (no hit lands)', note: 'Whipon: $00A5 (the time John is stunned after a hit) held at 5 — no hit registers', ram: ram('00A5:05') },
  { id: 'health-ram', name: 'Health held full', note: 'Rune, VisitntX: $00AC held at 16', ram: ram('00AC:10') },
  { id: 'walls', name: 'Walk through walls', note: 'ours: the wall check answers 0 ($E1DD), and walking out of every room is not a fall ($F43C)', genie: ['OXSVIPSE', 'AESVTPNL', 'OZUNGGSX'] },
  { id: 'time', name: 'Infinite time', note: 'Galoob: the clock never moves ($F1BC → RTS)', genie: ['AVUNGPSZ'] },
];
// Our floor select: `LDA #$05 / STA $0497` at $977F (a new game's floor index) put to another.
const NAMES = ['4th', '30th', '31st', '32nd', '33rd', '34th', '35th']; // the game's own words, PRG $11531
for (let k = 0; k < 8; k++) {
  if (k === 5) continue; // the game's own start
  const name = k === 7 ? 'the roof' : `the ${NAMES[k]} floor`;
  const c: Cheat = { id: `floor-${k}`, name: `Start on ${name}`, note: 'ours: a new game starts there', pick: 'floor', genie: [encode({ address: 0x977f, value: k, compare: 0x05 })] };
  if (k === 0) Object.assign(c, { note: 'ours: John starts below the floor’s one screen and walks in through the wall', needs: ['walls'] });
  cheats.push(c);
}

const book = readFileSync(new URL('../fceux/GAME-GENIE.md', import.meta.url), 'utf8');
const missing = cheats.flatMap((c) => c.genie ?? []).filter((g) => !book.includes(g));
if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
writeFileSync(
  new URL('../cheats.json', import.meta.url),
  JSON.stringify({ game: 'Die Hard', for: 'the USA cartridge', roms: [sha1], source: 'die-hard/STATUS.md §9-§10; the known codes from GameHacking.org (fceux/KNOWN-CODES.md), credited by author', cheats }, null, 1) + '\n',
);
console.log(`${cheats.length} cheats → cheats.json (PRG+CHR SHA-1 ${sha1})`);
