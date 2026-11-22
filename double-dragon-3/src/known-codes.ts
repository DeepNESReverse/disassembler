/**
 * Every Game Genie code of fceux/KNOWN-CODES.md decoded and set against the cartridge (STATUS §8): the
 * address, the value, the compare byte, and the 8 KB PRG banks whose byte at that address is the
 * compare (8 letters) — the code takes there only. The MMC3 here keeps `$C000-$FFFF` fixed (banks 14,
 * 15: the game's bank select is `$86`/`$87`, bit 6 clear) and switches `$8000-$BFFF` (any of banks
 * 0-13). A 6-letter code has no compare: it takes in every bank there. Each code is also checked
 * against the first release (PRG0, `~/roms/dendy/nes/… (USA).nes`), which most were made for.
 *   node --experimental-strip-types --no-warnings src/known-codes.ts
 */
import { readFileSync } from 'node:fs';
import { decode } from './game-genie.ts';
import { PRG } from './level.ts';

const prg0 = (() => {
  const f = readFileSync(`${process.env.HOME}/roms/dendy/nes/Double Dragon II - The Revenge (USA).nes`);
  return f.subarray(16, 16 + f[4] * 0x4000);
})();

export const rows = readFileSync(new URL('../fceux/KNOWN-CODES.md', import.meta.url), 'utf8')
  .split('\n')
  .filter((l) => l.startsWith('| ') && !l.startsWith('| title') && !l.startsWith('|---'))
  .map((l) => l.split('|').map((c) => c.trim()))
  .map(([, title, author, device, page, codes]) => ({ title, author, device, page, codes: codes.split(/\s+/) }));

const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
export function banksOf(address: number, compare?: number, prg: Uint8Array = PRG): number[] {
  const banks = address >= 0xe000 ? [15] : address >= 0xc000 ? [14] : [...Array(14).keys()];
  return banks.filter((b) => compare === undefined || prg[b * 0x2000 + (address & 0x1fff)] === compare);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let all = 0;
  let none = 0;
  let differs = 0;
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
      const banks0 = banksOf(d.address, d.compare, prg0);
      if (!banks.length) none++;
      // A 6-letter code at the fixed banks: does Rev 1 hold the same byte there as PRG0?
      const fixedSame = d.compare === undefined && d.address >= 0xc000 ? PRG[banks[0] * 0x2000 + (d.address & 0x1fff)] === prg0[banks[0] * 0x2000 + (d.address & 0x1fff)] : null;
      if (fixedSame === false) differs++;
      parts.push(
        `${c} $${h(d.address, 4)}=${h(d.value)}${d.compare !== undefined ? ` if ${h(d.compare)}` : ''} → ` +
          (d.compare === undefined
            ? `no compare${fixedSame === false ? ' (Rev 1 differs from PRG0 there)' : ''}`
            : `${banks.length ? `bank ${banks.join(',')}` : 'NO BANK'} (PRG0 ${banks0.join(',') || 'none'})`),
      );
    }
    console.log(`${r.title} (${r.author}, ${r.page}): ${parts.join('; ')}`);
  }
  console.log(`${all} codes, ${none} whose compare byte is in no bank of Rev 1, ${differs} 6-letter codes on a fixed-bank byte Rev 1 changed`);
}
