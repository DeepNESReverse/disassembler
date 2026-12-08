/**
 * "Start on level n": the known Game Genie code LAVVTAAE ("start on the last stage", almarsguides)
 * is $E06E: 00 → 0B — the new game's `LDA #$00; STA $A8` (B15). Each value 0…11 tried: the ROM byte
 * patched as the Genie would, a new game started from power-on with Start pressed, and $A8 (the level)
 * and the player's X/Y read once the level plays; then the hit/health cells, to see it plays on.
 * Run: node --experimental-strip-types --no-warnings src/experiments/start-level.ts
 */
import { BUTTON, Machine } from '../machine.ts';
import { romFile } from '../rom.ts';

const base = romFile();
const prgEnd = 16 + base[4] * 16384;
const at = prgEnd - 0x2000 + (0xe06e - 0xe000);
if (base[at] !== 0 || base[at - 1] !== 0xa9 || base[at + 1] !== 0x85 || base[at + 2] !== 0xa8) throw new Error('not LDA #0 / STA $A8 at $E06E');
for (let n = 0; n < 12; n++) {
  const rom = base.slice();
  rom[at] = n;
  const m = new Machine(rom);
  let started = -1;
  for (let f = 0; f < 2400; f++) {
    m.frame(f % 40 < 2 && f > 120 && started < 0 ? BUTTON.start : 0);
    // the level plays: health shown and the player's slot alive
    if (started < 0 && m.ram[0xa8] === n && m.ram[0x74a] > 0 && m.ram[0x400] !== 0) started = f;
    if (started >= 0 && f > started + 300) break;
  }
  const x = m.ram[0x420] | (m.ram[0x440] << 8), y = m.ram[0x460] | (m.ram[0x480] << 8);
  console.log(`value ${n}: $A8=${m.ram[0xa8]} playing from frame ${started}, Ripley at (${x}, ${y}), health ${m.ram[0x74a]}, timer ${m.ram[0x742]}${m.ram[0x743]}:${m.ram[0x744]}`);
}
