/**
 * The game's cheats for every player of the repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Only what the experiments proved on our cartridge (STATUS §6):
 * src/experiments/known-codes.ts (the known codes, each measured with and without),
 * src/experiments/our-codes.ts, one-hit.ts, street-select.ts (ours), and libs/kit's addr-reads.ts
 * (every Genie address read with its compare value in one bank only on the whole run). Every Genie
 * code written must be in fceux/GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from '../libs/kit/src/game-genie.ts';
import { romFile } from './rom.ts';
import { CLONES, ONE_HIT } from './experiments/one-hit.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

type Cheat = { id: string; name: string; note?: string; genie?: string[]; ram?: { address: string; value: number }[]; pick?: string; needs?: string[] };
const ram = (s: string) => s.split(/\s+/).map((c) => { const [a, v] = c.split(':'); return { address: '$' + a.toUpperCase(), value: parseInt(v, 16) }; });
const gg = (address: number, compare: number, value: number) => encode({ address, value, compare });

const cheats: Cheat[] = [
  { id: 'health', name: 'Infinite health', note: 'Ugetab: a hit no longer stores the lowered HEALTH ($AC38 STA $EB → LDA; the Proto Cola factory’s hits from frame 31 150: $59 stays, without $59 → $35)', genie: ['SZUXEGSA'] },
  { id: 'no-capture', name: 'Never captured', note: 'ours: at HEALTH 0 the hero neither falls ($AA82) nor is taken away for the next hero ($D408): both `LDA $EB` → `LDA $80`', genie: [gg(0xaa82, 0xeb, 0x80), gg(0xd408, 0xeb, 0x80)] },
  { id: 'time', name: 'Infinite time', note: 'Ugetab: the clock stops ($D535 DEC $07FF → LDA; from frame 7 600 it stays 10:59, without 9:63 by 11 200)', pick: 'time', genie: ['SZUIISVK'] },
  { id: 'time-seconds', name: 'Timer seconds held at 99', note: 'Rune: $07FF held at 99 — the clock stops', pick: 'time', ram: ram('07FF:99') },
  { id: 'time-minutes', name: 'Timer minutes held at 99', note: 'Rune: $07FE held at 99 — the clock shows 99 and never runs out', pick: 'time', ram: ram('07FE:99') },
  { id: 'money', name: 'Infinite maximum money', note: 'Ugetab: $0702 held at FF — the menu’s CASH 1275.00 (the cell ×5 dollars; the run’s 20.00)', ram: ram('0702:FF') },
  { id: 'power', name: 'Infinite power', note: 'ours: a new game’s POWER full ($A68E, $A6A4: FF, no gauge, → FE) and a power takes none ($D390 STA $9C → BIT; the Mega Mall’s powers from 17 600: FE stays, without FE → AE)', genie: [gg(0xa68e, 0xff, 0xfe), gg(0xa6a4, 0xff, 0xfe), gg(0xd390, 0x85, 0x24)] },
  { id: 'one-hit', name: 'Enemies go down at one hit', note: 'ours: a standing robot hit is destroyed, not knocked down ($AF85 JSR $B171 → JMP $AE22), whatever the damage ($B1AA’s toughness table pointed at $BB02, bytes ≤ 1); 3RD AVE from 7 700: destroyed on 7 791, without knocked down and finished on 7 897', genie: ONE_HIT },
  { id: 'clones', name: 'Clones go down at one hit', note: 'ours: the clones’ hit counts 25, 30, 35 ($AE5B, $B06A, $ADA5) → 1; the Proto Cola factory from 28 990: the first clone gone at the first hit (29 080), without 10 hits by 29 344 and on', genie: CLONES },
];
// Our street select: a new game's first scene is C STREET (scene 6, $B414 = $1E, and $B3FC's `CMP #$1E`
// gives it the walk-in at x 614); both put to another street's area (STATUS §4) start the game there.
export const STREETS: [number, string][] = [[0x16, 'A STREET'], [0x02, 'B STREET'], [0x24, 'D STREET'], [0x28, '1ST AVE'], [0x09, '2ND AVE'], [0x2c, '3RD AVE'], [0x33, '4TH AVE'], [0x38, '5TH AVE'], [0x3c, '6TH AVE']];
for (const [area, name] of STREETS)
  cheats.push({ id: `street-${area.toString(16).padStart(2, '0')}`, name: `Start on ${name}`, note: `ours: a new game starts on ${name} (area $${area.toString(16).toUpperCase().padStart(2, '0')}), not C STREET`, pick: 'street', genie: [gg(0xb414, 0x1e, area), gg(0xb3fc, 0x1e, area)] });

if (process.argv[1]?.endsWith('cheats.ts')) {
  const book = readFileSync(new URL('../fceux/GAME-GENIE.md', import.meta.url), 'utf8');
  const missing = cheats.flatMap((c) => c.genie ?? []).filter((g) => !book.includes(g));
  if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
  writeFileSync(
    new URL('../cheats.json', import.meta.url),
    JSON.stringify({ game: 'Defenders of Dynatron City', for: 'the USA cartridge', roms: [sha1], source: 'defenders-of-dynatron-city/STATUS.md §6; the known codes from GameHacking.org (fceux/KNOWN-CODES.md), credited by author', cheats }, null, 1) + '\n',
  );
  console.log(`${cheats.length} cheats → cheats.json (PRG+CHR SHA-1 ${sha1})`);
}
export { cheats };
