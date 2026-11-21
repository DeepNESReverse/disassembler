/**
 * §39 colours: the bar's boss and the T-800 — their $0527/$0528 (the drawer's $8B = $0527 >> 1 | $0528 is
 * EORed into each sprite's attribute) and the attribute bytes of their sprites, at 8 500 (both on screen);
 * and every STA $8B (85 8B) in the drawer, bank 4 $8180-$8600.
 *   node --experimental-strip-types --no-warnings src/experiments/skin-pal.ts
 */
import { romFile } from '../rom.ts';
import { Run } from '../run.ts';

const run = new Run();
const r = run.m.ram;
const w = (a: number) => r[a] | (r[a + 1] << 8);
for (const f of [8480, 8500, 8540]) {
  run.to(f);
  for (let s = 0; s < 0x20; s += 2) {
    if (s && r[0x547 + s] !== 0x24) continue;
    const sx = w(0x427 + s) - (w(0xc4) + 16);
    const attrs = new Set<string>();
    for (let i = 0; i < 256; i += 4) if (r[0x200 + i] < 0xef && Math.abs(r[0x203 + i] - sx) < 28) attrs.add(r[0x202 + i].toString(16));
    console.log(`${f} slot ${s} ${s ? 'boss' : 'T-800'}: 0527=${r[0x527 + s].toString(16)} 0528=${r[0x528 + s].toString(16)} 8B=${((r[0x527 + s] >> 1) | r[0x528 + s]).toString(16)} attrs ${[...attrs].join(' ')}`);
  }
}
const prg = romFile().subarray(16);
const sites: string[] = [];
for (let a = 0x8180; a < 0x8600; a++) if (prg[4 * 0x2000 + (a & 0x1fff)] === 0x85 && prg[4 * 0x2000 + ((a + 1) & 0x1fff)] === 0x8b) sites.push(a.toString(16));
console.log('STA $8B at', sites.join(' '));
