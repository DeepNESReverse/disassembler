/**
 * Knocked down with the invulnerability on? Randil's TAS played on this machine without a cheat and
 * with $03C8 held at $4A (every read of it answers $4A, as the player's cheats do): every write of a
 * knocked/hurt animation to Ripley's $04C0 (#$15/#$16 a blow, #$0E/#$0F a fall), with the code that
 * wrote it and the routine that called that code (the return address on the stack).
 * Run: node --experimental-strip-types --no-warnings src/experiments/tas-knock.ts [fm2] [frames]
 */
import { readFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';

const fm2 = process.argv[2] ?? '/Users/alex.m/Downloads/alien3-randil.fm2';
const frames = Number(process.argv[3] ?? 30000);
const pads = readFileSync(fm2, 'utf8').split('\n').filter((l) => l.startsWith('|')).map((l) => {
  const p = l.split('|')[2] ?? '';
  let b = 0;
  'RLDUTSBA'.split('').forEach((c, i) => { if (p[i] && p[i] !== '.' && p[i] !== ' ') b |= 0x80 >> i; });
  return b;
});
const KNOCK = new Set([0x15, 0x16, 0x0e, 0x0f]);
for (const cheat of [false, true]) {
  const m = new Machine(romFile());
  const nes = m.nes as unknown as { read(a: number): number; cpu?: { s?: number; sp?: number } };
  if (cheat) { const read = nes.read.bind(nes); nes.read = (a: number) => (a === 0x3c8 ? 0x4a : read(a)); }
  let f = 0, pc = 0;
  const seen = new Map<string, number[]>();
  m.hooks.exec = (p) => { pc = p; };
  m.hooks.write = (a, v) => {
    if (a !== 0x4c0 || !KNOCK.has(v)) return;
    const sp = 0x100 + ((m as unknown as { nes: { cpu: { s: number } } }).nes.cpu?.s ?? 0);
    const ret = ((m.ram[(sp + 2) & 0x1ff] << 8) | m.ram[(sp + 1) & 0x1ff]) + 1;
    const k = `#$${v.toString(16)} at ${m.bankAt(pc)}:$${pc.toString(16)} from $${ret.toString(16)}`;
    const list = seen.get(k) ?? [];
    if (list.length < 6) list.push(f);
    seen.set(k, list);
  };
  let hpLost = 0, last = -1;
  for (f = 0; f < Math.min(frames, pads.length); f++) {
    m.frame(pads[f]);
    const h = m.ram[0x74a];
    if (last >= 0 && h < last) hpLost += last - h;
    last = h;
  }
  console.log(cheat ? '== $03C8 answers $4A' : '== no cheat', `frames ${f}, level now ${m.ram[0xa8] + 1}, health lost ${hpLost}`);
  for (const [k, at] of seen) console.log(' ', k, 'frames', at.join(' '));
}
