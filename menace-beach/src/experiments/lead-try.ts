/**
 * Which start makes the BizHawk movie play here: `lead` empty frames in front of it, and the RAM at
 * power-on as FCEUX has it (00 00 00 00 FF FF FF FF…) or zeroed (NesHawk's). For each, the frames
 * where a RAM cell (the lives) changes.
 *   node --experimental-strip-types --no-warnings src/experiments/lead-try.ts <Input Log.txt> <cell hex>
 */
import { readFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';

const [log, cellText = '0'] = process.argv.slice(2);
const rows = readFileSync(log, 'utf8')
  .split(/\r?\n/)
  .filter((l) => l.startsWith('|'));
// BizHawk's order U D L R S s B A → this NES's bits (A 1, B 2, select 4, start 8, up 16, down 32, left 64, right 128).
const BITS = [16, 32, 64, 128, 8, 4, 2, 1];
const pads = rows.map((r) =>
  [...(r.split('|')[2] ?? '')].reduce((b, c, i) => (c !== '.' && c !== ' ' ? b | BITS[i] : b), 0)
);
const cell = parseInt(cellText, 16);
for (const zero of [false, true]) {
  for (const lead of [0, 1, 2, 3]) {
    const m = new Machine(romFile());
    if (zero) m.ram.fill(0);
    const changes: string[] = [];
    let last = -1;
    const all = [...new Array(lead).fill(0), ...pads];
    for (let f = 0; f < all.length; f++) {
      m.frame(all[f]);
      const v = m.ram[cell];
      if (v !== last) changes.push(`${f}:${v}`), (last = v);
    }
    console.log(`${zero ? 'zero RAM ' : 'FCEUX RAM'} lead ${lead}: $${cell.toString(16)} ${changes.slice(0, 12).join(' ')}`);
  }
}
