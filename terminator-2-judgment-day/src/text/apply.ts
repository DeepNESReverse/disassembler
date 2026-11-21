/**
 * The game's text changed through the boss script (STATUS §52): the lines of src/text/texts.json (src/text/dump.ts)
 * edited on the text page (src/text/editor.ts) are kept in src/text/edits.json { "<file offset>": "<new text>" } and
 * written into fceux/boss-skin.lua between `-- TEXTS BEGIN` / `-- TEXTS END` as runs { offset, ours, the game's }:
 * the script puts ours into the loaded ROM (rom.writebyte, PRG) when it starts and the game's back when it stops.
 * A line changes in place: its bytes are the font's tiles (dump.ts CODE: A-Z 0-9 . ( ) ; : ' ? ! - # , " © $ ®,
 * {hh} for any other tile), as many as the game's or fewer (the rest spaces) — the scripts' commands round it stay.
 *   node --experimental-strip-types --no-warnings src/text/apply.ts   (writes the script's block from edits.json)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { romFile } from '../rom.ts';

/** A line of src/text/texts.json (dump.ts's Line). */
export interface Line { offset: number; bank: number; cpu: number; col: number; row: number; length: number; text: string; wait?: number; kind: 'script' | 'first' | 'loose'; before?: string }
// The font (dump.ts CHARS — that module scans the ROM when loaded, so the table is kept here too; keep the two alike).
export const CHARS: Record<number, string> = { 0x00: ' ', 0x03: '.', 0x04: '©', 0x05: '$', 0x53: '(', 0x54: ')', 0x55: ';', 0x56: ':', 0x57: "'", 0x58: '?', 0x59: '!', 0x5a: '-', 0x5b: '#', 0x5c: ',', 0x5d: '"', 0x60: '®' };
for (let d = 0; d < 10; d++) CHARS[0x2f + d] = String(d);
for (let l = 0; l < 26; l++) CHARS[0x39 + l] = String.fromCharCode(65 + l);
export const CODE: Record<string, number> = Object.fromEntries(Object.entries(CHARS).map(([b, c]) => [c, Number(b)]));

export const EDITS = 'src/text/edits.json';
const SCRIPT = 'fceux/boss-skin.lua';

export const lines = (): Line[] => JSON.parse(readFileSync('src/text/texts.json', 'utf8'));
export const loadEdits = (): Record<string, string> => (existsSync(EDITS) ? JSON.parse(readFileSync(EDITS, 'utf8')) : {});

/** A text as the font's bytes, or what is wrong with it. Lower case is taken as upper. */
export function encode(text: string): { bytes: number[]; bad: string[] } {
  const bytes: number[] = [], bad: string[] = [];
  const t = text.toUpperCase();
  for (let i = 0; i < t.length; i++) {
    const raw = t.slice(i).match(/^\{([0-9A-F]{2})\}/);
    if (raw) { bytes.push(parseInt(raw[1], 16)); i += 3; continue; }
    const c = t[i] === '“' || t[i] === '”' ? '"' : t[i] === '’' ? "'" : t[i];
    if (c in CODE) bytes.push(CODE[c]); else bad.push(c);
  }
  return { bytes, bad };
}

/** Checks the edits against their lines: the runs for the script, and the faults per offset. */
export function runsOf(edits: Record<string, string>) {
  const rom = romFile(), byOffset = new Map(lines().map((l) => [l.offset, l]));
  const runs: { offset: number; ours: number[]; game: number[] }[] = [], faults: Record<string, string> = {};
  for (const [k, text] of Object.entries(edits)) {
    const l = byOffset.get(Number(k));
    if (!l) { faults[k] = 'no such line'; continue; }
    const { bytes, bad } = encode(text);
    if (bad.length) { faults[k] = `not in the game's font: ${[...new Set(bad)].join(' ')}`; continue; }
    if (bytes.length > l.length) { faults[k] = `${bytes.length} characters, the line has room for ${l.length}`; continue; }
    // (the bytes of the line as the game reads them: characters, and the waits inside it kept where they were)
    const game = Array.from(rom.subarray(l.offset, l.offset + l.length));
    const slots = game.map((b, i) => (b < 0x80 && !(i > 0 && game[i - 1] === 0x8d) ? i : -1)).filter((i) => i >= 0);
    if (bytes.length > slots.length) { faults[k] = `${bytes.length} characters, the line has room for ${slots.length}`; continue; }
    const ours = game.slice();
    slots.forEach((at, n) => { ours[at] = n < bytes.length ? bytes[n] : 0x00; });
    if (ours.some((b, i) => b !== game[i])) runs.push({ offset: l.offset, ours, game });
  }
  return { runs, faults };
}

/** The script's block from the edits; returns the runs written and the faults (lines left out). */
/**
 * Blocks laid out anew where two lines and the command between them are rewritten as one (the line breaks moved:
 * "YOU FORGOT TO SAY" over the 8 characters "I SWEAR had, `8D 28 81 01 18` — wait, cursor to column 1 of row
 * 24 — then "PLEASE" in quotes, the rest one-frame waits `8D 01`: spaces would move the cursor on). Each takes the place of the lines it covers, and must keep the
 * span's length (the bike intro's "NOT TODAY": its two 40-frame waits between the lines given up for the 4 letters).
 * src/text/blocks.json: { "<offset>": ["text", [command bytes], "text", …] }.
 */
export const BLOCKS = 'src/text/blocks.json';
export function blockRuns() {
  const rom = romFile(), out: { offset: number; ours: number[]; game: number[] }[] = [], faults: Record<string, string> = {};
  const blocks = existsSync(BLOCKS) ? (JSON.parse(readFileSync(BLOCKS, 'utf8')) as Record<string, { span: number; parts: (string | number[])[] }>) : {};
  for (const [k, b] of Object.entries(blocks)) {
    const ours: number[] = [];
    for (const p of b.parts) {
      if (typeof p !== 'string') { ours.push(...p); continue; }
      const { bytes, bad } = encode(p);
      if (bad.length) faults[k] = `not in the game's font: ${bad.join(' ')}`;
      ours.push(...bytes);
    }
    if (ours.length > b.span) { faults[k] = `${ours.length} bytes, the span has ${b.span}`; continue; }
    while (ours.length < b.span) ours.push(0x00);
    out.push({ offset: Number(k), ours, game: Array.from(rom.subarray(Number(k), Number(k) + b.span)) });
  }
  return { runs: out, faults };
}

export function writeLuaTexts(edits = loadEdits()) {
  const lineRuns = runsOf(edits), blocks = blockRuns();
  const inBlock = (o: number) => blocks.runs.some((b) => o >= b.offset && o < b.offset + b.ours.length);
  const runs = [...lineRuns.runs.filter((r) => !inBlock(r.offset)), ...blocks.runs];
  const faults = { ...lineRuns.faults, ...blocks.faults };
  const hex = (b: number[]) => b.map((v) => v.toString(16).padStart(2, '0').toUpperCase()).join('');
  const block = [
    '-- TEXTS BEGIN (written by src/text/apply.ts from src/text/edits.json — the text page, not by hand)',
    `-- ${runs.length} lines of the game's text changed in place: { offset in the .nes file, ours, the game's }.`,
    'local TEXTS = {',
    ...runs.map((r) => `  {0x${r.offset.toString(16).toUpperCase()}, "${hex(r.ours)}", "${hex(r.game)}"},`),
    '}',
    '-- TEXTS END',
  ].join('\n');
  const src = readFileSync(SCRIPT, 'utf8');
  const a = src.indexOf('-- TEXTS BEGIN'), b = src.indexOf('-- TEXTS END');
  if (a < 0 || b < 0) throw new Error(`${SCRIPT}: no TEXTS BEGIN / END lines`);
  writeFileSync(SCRIPT, src.slice(0, a) + block + src.slice(b + '-- TEXTS END'.length));
  return { runs: runs.length, faults };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = writeLuaTexts();
  console.log(`${SCRIPT}: ${r.runs} lines changed${Object.keys(r.faults).length ? `; left out: ${JSON.stringify(r.faults)}` : ''}`);
}
