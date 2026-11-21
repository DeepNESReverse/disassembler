/**
 * Every piece of text in Terminator 2 (STATUS §41), with where it lies, so it can be changed (through the boss
 * script, as the screens are). The game's text is in its screen scripts (the same interpreter that draws the title
 * and the stop-hand: commands are bytes from $80 — `81 col row` put the cursor, `8D n` waits n frames while
 * typing, `82 p` a palette, `83` ends …) and the characters are tile numbers of its font (banks 0/1):
 *   00 space, 2F-38 digits 0-9, 39-52 A-Z, 03 . , 53 ( , 54 ) , 55 ; , 56 : , 57 ' , 58 ? , 59 ! , 5A - , 5B # ,
 *   5C , (comma), 5D " , 04 ©, 05 $, 60 ®.
 * Found by the stop-hand's lines (`" I SWEAR` / `I WILL NOT KILL ANYBODY."` at $EFED in the fixed bank, typed by
 * $CAEA). The scan: every `81 col row` followed by text, read on through further lines and waits until another
 * command or a byte that is no character; then, apart, runs of characters with no cursor before them (other
 * routines' text, words in tables).
 * Out: src/text/texts.json (each line: file offset, the bank and CPU address it is read at, row, col, the bytes'
 * length, the text) and src/text/texts.txt to read.
 *   node --experimental-strip-types --no-warnings src/text/dump.ts
 */
import { writeFileSync } from 'node:fs';
import { romFile } from '../rom.ts';

export const CHARS: Record<number, string> = { 0x00: ' ', 0x03: '.', 0x04: '©', 0x05: '$', 0x53: '(', 0x54: ')', 0x55: ';', 0x56: ':', 0x57: "'", 0x58: '?', 0x59: '!', 0x5a: '-', 0x5b: '#', 0x5c: ',', 0x5d: '"', 0x60: '®' };
for (let d = 0; d < 10; d++) CHARS[0x2f + d] = String(d);
for (let l = 0; l < 26; l++) CHARS[0x39 + l] = String.fromCharCode(65 + l);
export const CODE: Record<string, number> = Object.fromEntries(Object.entries(CHARS).map(([b, c]) => [c, Number(b)]));

export interface Line { offset: number; bank: number; cpu: number; col: number; row: number; length: number; text: string; wait?: number; kind: 'script' | 'first' | 'loose'; before?: string }

const rom = romFile();
const prgSize = rom[4] * 16384;
/** Where a PRG byte is read: its 8 KB bank and the CPU address (the fixed last 16 KB at $C000, others as $A000/$8000). */
const where = (off: number) => {
  const p = off - 16, bank = p >> 13;
  if (p >= prgSize - 0x4000) return { bank, cpu: 0xc000 + (p - (prgSize - 0x4000)) };
  return { bank, cpu: 0x8000 + (p & 0x1fff) }; // switchable: $8000 or $A000 (the bank's slot is the code's choice)
};
// In a script line any tile under $80 is a character; those the table does not name show as {hh}.
const isChar = (b: number) => b in CHARS;
const inLine = (b: number) => b < 0x80;
const show = (b: number) => CHARS[b] ?? `{${b.toString(16).padStart(2, '0')}}`;
const letters = (s: string) => (s.match(/[A-Z]/g) ?? []).length;

const lines: Line[] = [];
const taken = new Uint8Array(rom.length);
// Scripts: 81 col row, then characters; 8D n (a wait) inside goes on; another 81 starts the next line.
for (let i = 16; i < 16 + prgSize - 3; i++) {
  if (rom[i] !== 0x81 || rom[i + 1] >= 32 || rom[i + 2] >= 30 || !inLine(rom[i + 3])) continue;
  let j = i;
  const found: Line[] = [];
  while (j < 16 + prgSize - 3 && rom[j] === 0x81 && rom[j + 1] < 32 && rom[j + 2] < 30) {
    const col = rom[j + 1], row = rom[j + 2];
    let k = j + 3, text = '', wait = 0;
    while (k < 16 + prgSize) {
      if (inLine(rom[k])) { text += show(rom[k]); k++; continue; }
      if (rom[k] === 0x8d && text.length) { wait += rom[k + 1]; k += 2; if (inLine(rom[k])) { continue; } break; }
      break;
    }
    if (!text.length) break;
    found.push({ offset: j + 3, ...where(j + 3), col, row, length: k - (j + 3), text, ...(wait ? { wait } : {}), kind: 'script' });
    j = k;
    while (rom[j] === 0x8d) j += 2; // waits between lines
  }
  const joined = found.map((f) => f.text).join('');
  if (!found.length || letters(joined) < 3 || (joined.match(/\{/g) ?? []).length * 3 > letters(joined)) continue;
  for (const f of found) { lines.push(f); for (let k = f.offset - 3; k < f.offset + f.length; k++) taken[k] = 1; }
  i = j - 1;
}
// Loose text: 5+ characters, mostly letters, words apart by spaces, not inside a script line.
const loose: Line[] = [];
for (let i = 16; i < 16 + prgSize; i++) {
  if (taken[i] || !isChar(rom[i]) || rom[i] === 0) continue;
  let k = i, text = '';
  while (k < 16 + prgSize && isChar(rom[k]) && !taken[k]) { text += CHARS[rom[k]]; k++; }
  const t = text.trim();
  // A script's first line, its cursor put some other way: a command (byte from $80) and its argument just before
  // (e.g. `89 06 82 01` after a JSR $CA46 whose script follows it inline), or a command right before it (`8D 0A 90 91`
  // then `"...MODEL 101, NO WAY."` in the dialogue after level 2: §54 — the user could not find it). Such a line may be
  // mostly dots, digits and commas: after a command three letters in a row will do.
  // (or `8C col row`, the cursor put by two arguments: `80 8C 09 0A` then "T-1000 NEUTRALIZED." over the ending's
  // text — the user could not find it either)
  const first = rom[i - 1] >= 0x80 || (rom[i - 2] >= 0x80 && rom[i - 2] < 0x90) || rom[i - 3] === 0x8c;
  // (a first line passes on its own: "T-1000 DESTROYED." after `89 01 82 01`, the steel mill's last boss — 10
  // letters in 17, digits and a dash — was dropped as not wordy; the user saw it in the game and not in the text)
  const wordy = letters(t) >= t.length * 0.6 || rom[i - 1] >= 0x80 || first;
  if (t.length >= 5 && wordy && /[A-Z]{3}/.test(t) && !/(.)\1\1\1/.test(t)) {
    const before = Array.from(rom.subarray(i - 4, i), (v) => v.toString(16).padStart(2, '0')).join(' ');
    loose.push({ offset: i, ...where(i), col: -1, row: -1, length: text.length, text, kind: first ? 'first' : 'loose', before });
  }
  i = k;
}
const all = [...lines, ...loose].sort((a, b) => a.offset - b.offset);
const firsts = loose.filter((l) => l.kind === 'first');
writeFileSync('src/text/texts.json', JSON.stringify(all, null, 1));
const hex = (v: number, n = 4) => v.toString(16).toUpperCase().padStart(n, '0');
const txt = [
  `# Terminator 2 (USA) — the game's text: ${lines.length} script lines, ${firsts.length} first lines (cursor set another way), ${loose.length - firsts.length} loose runs (src/text/dump.ts)`,
  '# The scripts, in ROM order. file offset | bank:cpu | col,row ("first": after other commands) | length | text',
  ...all.filter((l) => l.kind !== 'loose').map((l) => `${hex(l.offset, 5)} | ${hex(l.bank, 2)}:${hex(l.cpu)} | ${l.kind === 'first' ? 'first' : `${String(l.col).padStart(2)},${String(l.row).padStart(2)}`} | ${String(l.length).padStart(2)} | ${l.text}${l.wait ? `   (waits ${l.wait})` : ''}${l.kind === 'first' ? `   [after ${l.before}]` : ''}`),
  '', '# loose (no command right before them — other routines, tables, HUD words; a leading odd character is often a length or place byte)',
  ...loose.filter((l) => l.kind === 'loose').map((l) => `${hex(l.offset, 5)} | ${hex(l.bank, 2)}:${hex(l.cpu)} |   -   | ${String(l.length).padStart(2)} | ${l.text}`),
].join('\n');
writeFileSync('src/text/texts.txt', txt + '\n');
console.log(`${lines.length} script lines, ${firsts.length} first lines, ${loose.length - firsts.length} loose runs → src/text/texts.json, texts.txt`);
