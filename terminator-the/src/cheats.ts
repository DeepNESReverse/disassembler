/**
 * The Terminator's cheats for every player here (cheats.json, the disassembler README's "Cheats"),
 * built from what src/experiments/cheats-prove.ts proves (STATUS §6):
 *   node --experimental-strip-types --no-warnings src/cheats.ts   → cheats.json
 */
import { writeFileSync } from 'node:fs';
import { encode } from '../libs/kit/src/game-genie.ts';

/** $F0E5 `DEC $055B` (the health) read as `LDA $055B`: the hits take none (cheats-prove.ts). */
export const NO_DAMAGE = { address: 0xf0e5, value: 0xad, compare: 0xce };

// The parts as the maps page names them (src/maps.ts, src/play/player.js), by record.
const PARTS = [
  'The Skynet base: sewer 1', 'The Skynet base: sewer 2', 'The Skynet base: sewer 3', 'The Skynet base: sewer 4',
  'The Skynet base: the ruins', 'The Skynet base: the drive', 'The Skynet base: the drive, the tank', 'The Skynet base: part 4',
  'Los Angeles, 1984: the street', 'Los Angeles, 1984: the shop', 'Los Angeles, 1984: over the shop', 'Los Angeles, 1984: the top',
  'Hot pursuit', 'The police station', 'Get out of here', 'The factory: part 1', 'The factory: part 2',
];

const cheats = [
  {
    id: 'no-damage',
    name: 'No damage',
    note: 'The hits take no health ($F0E5 DEC $055B → LDA).',
    genie: [encode(NO_DAMAGE)],
  },
  ...PARTS.map((part, rec) => ({
    id: `start-${rec}`,
    name: `Start: ${part}`,
    pick: 'start',
    note: `The game starts record ${rec} ($0537 held): switch it on before Start on the title. Held, the part comes again when it ends.`,
    ram: [{ address: `$0537`, value: rec }],
  })),
];

if (import.meta.url === `file://${process.argv[1]}`) {
writeFileSync(
  'cheats.json',
  JSON.stringify(
    {
      game: 'The Terminator',
      for: 'the USA/Europe cartridge',
      roms: ['b57c4e9ce3212f4e75b71a733ff2907970521d40'],
      source: 'STATUS §6, src/experiments/cheats-prove.ts',
      cheats,
    },
    null,
    1,
  ) + '\n',
);
console.log(`cheats.json: ${cheats.length} cheats`);
}
