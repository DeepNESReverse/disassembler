/**
 * The Terminator's cheats for every player here (cheats.json, the disassembler README's "Cheats"),
 * built from what src/experiments/cheats-prove.ts and known-codes.ts prove (STATUS §6):
 *   node --experimental-strip-types --no-warnings src/cheats.ts   → cheats.json
 */
import { writeFileSync } from 'node:fs';

import { encode } from '../libs/kit/src/game-genie.ts';
import { romFile } from '../libs/kit/src/rom.ts';

/** The hero's hits as $80 off the struck one's health, not $18 / $1E (cheats-prove.ts): one hit kills. */
export const ONE_HIT = [
  { address: 0xbc29, value: 0x80, compare: 0x18 },
  { address: 0xbb49, value: 0x80, compare: 0x1e },
];

// The parts as the maps page names them (src/maps.ts, src/play/player.js), by record.
const PARTS = [
  'The Skynet base: sewer 1', 'The Skynet base: sewer 2', 'The Skynet base: sewer 3', 'The Skynet base: sewer 4',
  'The Skynet base: the ruins', 'The Skynet base: the drive', 'The Skynet base: the drive, the tank', 'The Skynet base: part 4',
  'Los Angeles, 1984: the street', 'Los Angeles, 1984: the shop', 'Los Angeles, 1984: over the shop', 'Los Angeles, 1984: the top',
  'Hot pursuit', 'The police station', 'Get out of here', 'The factory: part 1', 'The factory: part 2',
];

/**
 * The new game's part: $803C takes the part $0537 names from the table at $BE2D (bank 1, 3 bytes a
 * part: the record's address, then the story text's number or $FF); a new game reads its row 0 only
 * ($82F6, text 0). That row made part `rec`'s (the bytes that differ, compare row 0's) — the part's
 * record then sets $0537 itself ($E826), so the game goes on from there.
 */
const ROM = romFile().subarray(16);
const TABLE = 0x2000 + 0x1e2d;
export const START = (rec: number) =>
  [0, 1, 2]
    .map((k) => ({ address: 0xbe2d + k, value: ROM[TABLE + 3 * rec + k], compare: ROM[TABLE + k] }))
    .filter((c) => c.value !== c.compare);

// The known codes (fceux/KNOWN-CODES.md, GameHacking.org's page of this cartridge) each tried on it
// (src/experiments/known-codes.ts, STATUS §6), credited to their authors; ours beside them.
const GH = 'GameHacking.org';
const cheats = [
  ...PARTS.map((part, rec) => ({ part, rec })).slice(1).map(({ part, rec }) => ({
    id: `start-${rec}`,
    name: `Start: ${part}`,
    pick: 'start',
    group: 'Parts',
    note: `ours: a new game starts on record ${rec} (the part table's row 0 at $BE2D made row ${rec}'s).`,
    genie: START(rec).map(encode),
  })),
  { id: 'skip', name: 'Start skips the part', group: 'Parts', note: `${GH}, by Ramdemann: Start in play goes to the next part instead of pausing.`, genie: ['APSAPPEI', 'AUKALPEY'] },
  { id: 'health', name: 'Infinite health', group: 'The hero', pick: 'health', note: `${GH}, by DocLathropBrown: the hit's STA $0701 made LDA ($B8F7).`, genie: ['SXNLNESE'] },
  { id: 'health-ram', name: 'Infinite health (RAM)', group: 'The hero', pick: 'health', note: `${GH}, by VisitntX ("Infinite Energy"): $0701 held at $7F, 8 hearts.`, ram: [{ address: '$0701', value: 0x7f }] },
  { id: 'invincible', name: 'Invincibility', group: 'The hero', note: `${GH}, by nolberto82.`, genie: ['ATKSZPIA', 'KGKSAOOU', 'APEVAYEI'] },
  { id: 'lives', name: 'Infinite lives', group: 'The hero', pick: 'lives', note: `${GH}, by Ramdemann: DEC $0532 made LDA ($8024).`, genie: ['SZXAGEVK'] },
  { id: 'lives-ram', name: 'Infinite lives (RAM)', group: 'The hero', pick: 'lives', note: `${GH}, by VisitntX: $0532 held at $1B.`, ram: [{ address: '$0532', value: 0x1b }] },
  { id: 'pits', name: "Pits don't kill", group: 'The hero', note: `${GH}, by Ramdemann: a fall below the screen sets the health to $7C, not $FF ($F73B).`, genie: ['GYUNLNNN'] },
  { id: 'grenades', name: 'Infinite grenades', group: 'Weapons', pick: 'grenades', note: `${GH}, by DocLathropBrown: DEC $055B made LDA ($F0E5).`, genie: ['SXVYIEVK'] },
  { id: 'grenades-ram', name: 'Infinite grenades (RAM)', group: 'Weapons', pick: 'grenades', note: `${GH}, by Rune: $055B held at 99.`, ram: [{ address: '$055B', value: 0x63 }] },
  { id: 'weapons', name: 'Start with all weapons', group: 'Weapons', note: `${GH}, by Ramdemann: a life's weapon $0526 set to 5, not 2 ($B494).`, genie: ['IEOLGGZA'] },
  { id: 'one-hit', name: 'One hit kills', group: 'Enemies', note: 'ours: a punch, a kick or a shot takes $80 of the struck one\'s health, not $18 / $1E: the police fall at once.', genie: ONE_HIT.map(encode) },
];

if (import.meta.url === `file://${process.argv[1]}`) {
writeFileSync(
  'cheats.json',
  JSON.stringify(
    {
      game: 'The Terminator',
      for: 'the USA/Europe cartridge',
      roms: ['b57c4e9ce3212f4e75b71a733ff2907970521d40'],
      source: 'STATUS §6, src/experiments/cheats-prove.ts, src/experiments/known-codes.ts',
      groups: ['Parts', 'The hero', 'Weapons', 'Enemies'],
      cheats,
    },
    null,
    1,
  ) + '\n',
);
console.log(`cheats.json: ${cheats.length} cheats`);
}
