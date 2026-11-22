/**
 * Every Game Genie code of fceux/KNOWN-CODES.md decoded and set against the cartridge (STATUS §9):
 * the address, the value, the compare byte, and the 16 KB PRG banks whose byte at that address is
 * the compare (8 letters) — the code takes there only. MMC3 in mode 0 (`$8000` select bit 6 clear,
 * the run's `select 7`): `$C000-$DFFF` is the fixed bank 14, `$E000-$FFFF` bank 15, `$8000-$BFFF` any
 * of the 8 KB banks 0-13. A 6-letter code has no compare: it takes in every bank there.
 *   node --experimental-strip-types --no-warnings src/known-codes.ts
 */
import { readFileSync } from 'node:fs';
import { decode } from './game-genie.ts';
import { prg } from './level.ts';

const rows = readFileSync(new URL('../fceux/KNOWN-CODES.md', import.meta.url), 'utf8')
  .split('\n')
  .filter((l) => l.startsWith('| `'))
  .map((l) => l.split('|').map((c) => c.trim()))
  .map(([, codes, kind, title, author]) => ({ title, author, device: kind === 'GG' ? 'Game Genie' : kind, codes: codes.replace(/`/g, '').split(/\s+/).filter((c) => c && c !== '…') }));
export const KNOWN = rows;

const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
export function banksOf(address: number, compare?: number): number[] {
  const banks = address >= 0xe000 ? [15] : address >= 0xc000 ? [14] : [...Array(14).keys()];
  return banks.filter((b) => compare === undefined || prg[b * 0x2000 + (address & 0x1fff)] === compare);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let all = 0;
  let none = 0;
  for (const r of rows) {
    if (r.device !== 'Game Genie') continue;
    const parts: string[] = [];
    for (const c of r.codes) {
      if (c.includes('?')) {
        parts.push(`${c}: a template`);
        continue;
      }
      all++;
      const d = decode(c);
      const banks = banksOf(d.address, d.compare);
      if (!banks.length) none++;
      parts.push(`${c} $${h(d.address, 4)}=${h(d.value)}${d.compare !== undefined ? ` if ${h(d.compare)}` : ''} → ${banks.length ? `bank ${banks.join(',')}` : 'NO BANK'}`);
    }
    console.log(`${r.title} (${r.author}): ${parts.join('; ')}`);
  }
  console.log(`${all} codes, ${none} whose compare byte is in no bank of this cartridge`);
}
