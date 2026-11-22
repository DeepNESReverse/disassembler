/**
 * Every Game Genie code of fceux/KNOWN-CODES.md decoded and set against the cartridge (STATUS §8): the
 * address, the value, the compare byte, and the 8 KB PRG banks whose byte at that address is the
 * compare (8 letters) — the code takes there only. The MMC3 here keeps `$C000-$FFFF` fixed (banks 14,
 * 15: the game's bank select is `$06`/`$07`, bit 6 clear, `$FF1B`) and switches `$8000-$BFFF` (any of
 * banks 0-13). A 6-letter code has no compare: it takes in every bank there.
 *   node --experimental-strip-types --no-warnings src/known-codes.ts
 */
import { readFileSync } from 'node:fs';
import { decode } from './game-genie.ts';
import { PRG } from './level.ts';

const md = readFileSync(new URL('../fceux/KNOWN-CODES.md', import.meta.url), 'utf8');
const section = (name: string) => md.split('\n## ').find((s) => s.startsWith(name)) ?? '';
const table = (text: string) =>
  text
    .split('\n')
    .filter((l) => l.startsWith('| ') && !l.startsWith('| title') && !l.startsWith('| ---'))
    .map((l) => l.split('|').map((c) => c.trim()));

/** The Game Genie entries: title, author, codes. */
export const rows = table(section('Game Genie')).map(([, title, author, codes]) => ({ title, author, codes: codes.split(/\s+/) }));
/** The RAM entries: title, author, cells (address:value, `??` a template). */
export const ramRows = table(section('RAM')).map(([, title, author, cells]) => ({ title, author, cells: cells.split(/\s+/) }));

const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
export function banksOf(address: number, compare?: number, prg: Uint8Array = PRG): number[] {
  const banks = address >= 0xe000 ? [15] : address >= 0xc000 ? [14] : [...Array(14).keys()];
  return banks.filter((b) => compare === undefined || prg[b * 0x2000 + (address & 0x1fff)] === compare);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let all = 0;
  let none = 0;
  for (const r of rows) {
    const parts: string[] = [];
    for (const c of r.codes) {
      all++;
      const d = decode(c);
      const banks = banksOf(d.address, d.compare);
      if (d.compare !== undefined && !banks.length) none++;
      const fixedByte = d.address >= 0xc000 ? ` (the byte there ${h(PRG[banksOf(d.address)[0] * 0x2000 + (d.address & 0x1fff)])})` : '';
      parts.push(
        `${c} $${h(d.address, 4)}=${h(d.value)}${d.compare !== undefined ? ` if ${h(d.compare)}` : ''} → ` +
          (d.compare === undefined ? `no compare${fixedByte}` : banks.length ? `bank ${banks.join(',')}` : 'NO BANK'),
      );
    }
    console.log(`${r.title} (${r.author}): ${parts.join('; ')}`);
  }
  console.log(`${all} codes, ${none} whose compare byte is in no bank of this cartridge`);
}
