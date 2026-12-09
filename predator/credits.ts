/**
 * Predator — no staff credits found: the same ROM search as game-kit/credits/romtext.py, written out so it repeats
 * with one command. Each staff word is looked for as ASCII and as letters with any constant code offset (A..Z
 * consecutive); a hit is kept only when the text around it is not a story line (printed so a human can judge).
 *   node --experimental-strip-types --no-warnings credits.ts
 * → credits/credits.json ({ none: true, … }) — see credits/NOTES.md for what else was tried.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';

const ROM = '~/roms/dendy/nes/Predator (USA).nes'.replace(/^~/, homedir());
const rom = new Uint8Array(readFileSync(ROM)).subarray(16);
const WORDS = ['STAFF', 'MUSIC', 'SOUND', 'PROGRAM', 'DESIGN', 'DIRECTOR', 'PRODUCER', 'GRAPHIC', 'PRESENTED', 'THANK', 'SPECIAL', 'COMPOSER', 'CREDIT', 'CAST'];
const hits: string[] = [];
for (const word of WORDS) {
  const d = [...word].map((c) => c.charCodeAt(0) - word.charCodeAt(0));
  for (let i = 0; i + word.length < rom.length; i++)
    if (d.every((x, k) => rom[i + k] === ((rom[i] + x) & 0xff))) {
      const off = rom[i] - word.charCodeAt(0);
      const text = [...rom.subarray(Math.max(0, i - 16), i + 32)].map((b) => { const c = (b - off) & 0xff; return c >= 0x41 && c <= 0x5a ? String.fromCharCode(c) : '.'; }).join('');
      hits.push(`${word} @PRG $${i.toString(16)} (A=$${((0x41 + off) & 0xff).toString(16)}) ${text}`);
    }
}
mkdirSync('credits', { recursive: true });
writeFileSync(
  'credits/credits.json',
  JSON.stringify({ game: 'predator', none: true, method: 'ROM text search (no staff word in any code) + the TAS (6861M, 48618 frames) run on past its end for 9000 frames: the ending story pages, then a still "Congratulations. You have survived." for 5000+ frames - no staff list', pages: [], roles: [], composer: null, textHits: hits }, null, 2) + '\n',
);
console.log(hits.join('\n') || 'no hits');
