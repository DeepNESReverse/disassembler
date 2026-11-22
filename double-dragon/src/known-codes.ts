/**
 * Every Game Genie code of fceux/KNOWN-CODES.md decoded and set against the cartridge (STATUS §9):
 * the address, the value, the compare byte, and the 16 KB PRG banks whose byte at that address is
 * the compare (8 letters) — the code takes there only. `$C000-$FFFF` is the fixed bank 7 (MMC1,
 * 16 KB mode), `$8000-$BFFF` any of banks 0-6. A 6-letter code has no compare: it takes in every
 * bank there.
 *   node --experimental-strip-types --no-warnings src/known-codes.ts
 */
import { readFileSync } from 'node:fs';
import { decode } from './game-genie.ts';
import { PRG as prg } from './level.ts';

export const KNOWN = readFileSync(new URL('../fceux/KNOWN-CODES.md', import.meta.url), 'utf8')
  .split('\n')
  .filter((l) => /^\| \d+ \|/.test(l))
  .map((l) => l.split('|').map((c) => c.trim()))
  .map(([, n, title, author, device, codes]) => ({ n: Number(n), title, author, device, codes: codes.split('+').map((c) => c.trim()) }));

const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
export function banksOf(address: number, compare?: number): number[] {
  const banks = address >= 0xc000 ? [7] : [0, 1, 2, 3, 4, 5, 6];
  return banks.filter((b) => compare === undefined || prg[b * 0x4000 + (address & 0x3fff)] === compare);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let all = 0;
  let none = 0;
  let many = 0;
  for (const r of KNOWN) {
    if (r.device !== 'Game Genie') {
      console.log(`${r.n} ${r.title} (${r.author}): RAM ${r.codes.join(' ')}`);
      continue;
    }
    const parts: string[] = [];
    for (const c of r.codes) {
      all++;
      const d = decode(c);
      const banks = banksOf(d.address, d.compare);
      if (!banks.length) none++;
      if (banks.length > 1) many++;
      parts.push(`${c} $${h(d.address, 4)}=${h(d.value)}${d.compare !== undefined ? ` if ${h(d.compare)}` : ''} → ${banks.length ? `bank ${banks.join(',')}` : 'NO BANK'}`);
    }
    console.log(`${r.n} ${r.title} (${r.author}): ${parts.join('; ')}`);
  }
  console.log(`${all} Game Genie codes; ${none} whose compare byte is in no bank of this cartridge, ${many} that take in more than one bank`);
}
