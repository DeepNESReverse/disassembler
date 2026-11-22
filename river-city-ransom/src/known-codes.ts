/**
 * Every Game Genie code of fceux/KNOWN-CODES.md decoded and set against the cartridge (STATUS §9): the
 * address, the value, the compare byte, and the 8 KB PRG banks whose byte at that address is the
 * compare (8 letters) — the code takes there only. The MMC3 here keeps `$C000-$FFFF` fixed (banks 14,
 * 15) and switches `$8000-$BFFF` as a 16 KB pair (`$FED1`: R6 = 2n, R7 = 2n + 1). A 6-letter code has no
 * compare: it takes in every bank there.
 *   node --experimental-strip-types --no-warnings src/known-codes.ts
 */
import { readFileSync } from 'node:fs';
import { decode } from './game-genie.ts';
import { PRG } from './level.ts';

export const rows = readFileSync(new URL('../fceux/KNOWN-CODES.md', import.meta.url), 'utf8')
  .split('\n')
  .filter((l) => l.startsWith('| ') && !l.startsWith('| title') && !l.startsWith('|---'))
  .map((l) => l.split('|').map((c) => c.trim()))
  .map(([, title, author, device, codes]) => ({ title, author, device, codes: codes.split(/\s+/) }));

const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
export function banksOf(address: number, compare?: number): number[] {
  const banks =
    address >= 0xe000 ? [15] : address >= 0xc000 ? [14] : [...Array(14).keys()].filter((b) => (b & 1) === (address >= 0xa000 ? 1 : 0));
  return banks.filter((b) => compare === undefined || PRG[b * 0x2000 + (address & 0x1fff)] === compare);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let all = 0;
  let none = 0;
  for (const r of rows) {
    if (r.device !== 'Game Genie') continue;
    const parts: string[] = [];
    for (const c of r.codes) {
      all++;
      const d = decode(c);
      const banks = banksOf(d.address, d.compare);
      if (!banks.length) none++;
      parts.push(
        `${c} $${h(d.address, 4)}=${h(d.value)}${d.compare !== undefined ? ` if ${h(d.compare)}` : ''} → ` +
          (d.compare === undefined ? 'no compare' : banks.length ? `bank ${banks.join(',')}` : 'NO BANK'),
      );
    }
    console.log(`${r.title} (${r.author}): ${parts.join('; ')}`);
  }
  console.log(`${all} codes, ${none} whose compare byte is in no bank`);
}
