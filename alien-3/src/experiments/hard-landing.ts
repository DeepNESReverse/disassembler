/**
 * The knock-down the invulnerability timer does not stop: a landing after a long fall. B14:$D6B1
 * compares the fall's length ($6D) with $18; longer (or $45 set) → $D6B7: Ripley lies stunned ($DE = 1,
 * $E6 = $32 frames), a sound, a health point lost ($FAA7). The code NNUIGVAO makes the $18 a $FF.
 * Randil's TAS on this machine without and with it (the byte answered as the Genie would): how many
 * hard landings ($D6B7 run) and soft ones ($D6C9).
 * Run: node --experimental-strip-types --no-warnings src/experiments/hard-landing.ts [frames]
 */
import { readFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';

const pads = readFileSync('/Users/alex.m/Downloads/alien3-randil.fm2', 'utf8').split('\n').filter((l) => l.startsWith('|')).map((l) => {
  const p = l.split('|')[2] ?? '';
  let b = 0;
  'RLDUTSBA'.split('').forEach((c, i) => { if (p[i] && p[i] !== '.' && p[i] !== ' ') b |= 0x80 >> i; });
  return b;
});
const frames = Number(process.argv[2] ?? 20000);
for (const code of [false, true]) {
  const m = new Machine(romFile());
  if (code) {
    const nes = m.nes as unknown as { read(a: number): number };
    const read = nes.read.bind(nes);
    nes.read = (a: number) => { const v = read(a); return a === 0xd6b4 && v === 0x18 ? 0xff : v; };
  }
  let hard = 0, soft = 0;
  const at: number[] = [];
  let f = 0;
  m.hooks.exec = (pc) => {
    if (m.bankAt(pc) !== 14) return;
    if (pc === 0xd6b7) { hard++; if (at.length < 8) at.push(f); }
    if (pc === 0xd6c9) soft++;
  };
  for (f = 0; f < Math.min(frames, pads.length); f++) m.frame(pads[f]);
  console.log(`${code ? 'NNUIGVAO' : 'no code '}: hard landings ${hard} (frames ${at.join(' ')}), soft ${soft}`);
}
