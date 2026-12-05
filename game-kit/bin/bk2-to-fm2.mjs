#!/usr/bin/env node
/**
 * A BizHawk movie (NesHawk, `.bk2`) as an FCEUX `.fm2`, for any game (Predator's src/bk2-to-fm2.ts,
 * made general: the ROM, the author and the publication are arguments).
 *
 *   node ~/disassembler/game-kit/bin/bk2-to-fm2.mjs <movie.bk2> <rom.nes> <out.fm2> [--author Name] [--tas 5767M]
 *
 * The bk2 is a zip; its `Input Log.txt` rows `|PR|UDLRSsBA|UDLRSsBA|` become
 * `|c|RLDUTSBA|RLDUTSBA||`, one row per frame, a Power/Reset cell as FCEUX's command bits
 * (1 soft reset, 2 hard reset). The fm2's romChecksum is the MD5 of the ROM's PRG+CHR.
 *
 * `LEAD` empty frames go in front (default 1: FCEUX's power-on takes a frame more than NesHawk's —
 * Bart vs. the World, Predator). `MEND=row:k,…` puts k empty rows before row `row` (an index into the
 * rows above, the lead included), where NesHawk counts k frames more than FCEUX (Predator: twice).
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(name);
  if (i < 0) return def;
  const v = argv[i + 1];
  argv.splice(i, 2);
  return v;
};
const author = opt('--author', 'unknown');
const tas = opt('--tas', '');
const [bk2, romPath, outPath] = argv;
if (!outPath) {
  console.error('usage: bk2-to-fm2.mjs <movie.bk2> <rom.nes> <out.fm2> [--author Name] [--tas 5767M]');
  process.exit(1);
}

const unzip = (name) => execFileSync('unzip', ['-p', bk2, name], { maxBuffer: 1 << 28 }).toString('utf8');
const header = unzip('Header.txt');
const emu = /emuVersion (.*)/.exec(header)?.[1]?.trim() ?? '?';
const rows = unzip('Input Log.txt').split(/\r?\n/).filter((l) => l.startsWith('|'));

// BizHawk's order U D L R S s B A; FCEUX's R L D U T S B A.
const fromBk = (s) => {
  const on = (i) => s[i] !== '.' && s[i] !== ' ';
  return [3, 2, 1, 0, 4, 5, 6, 7].map((i, k) => (on(i) ? 'RLDUTSBA'[k] : '.')).join('');
};

const EMPTY = '|0|........|........||';
const LEAD = Number(process.env.LEAD ?? 1);
const out = new Array(LEAD).fill(EMPTY);
for (const r of rows) {
  const [, cmd = '..', p1 = '........', p2 = '........'] = r.split('|');
  const c = (cmd[0] !== '.' ? 2 : 0) | (cmd[1] !== '.' ? 1 : 0);
  out.push(`|${c}|${fromBk(p1)}|${fromBk(p2)}||`);
}
const mends = (process.env.MEND ?? '').split(',').filter(Boolean).map((x) => x.split(':').map(Number));
for (const [row, k] of [...mends].sort((a, b) => b[0] - a[0])) out.splice(row, 0, ...new Array(k).fill(EMPTY));

const rom = readFileSync(romPath);
const md5 = createHash('md5').update(rom.subarray(16)).digest('base64');
const num = Number(/\d+/.exec(tas)?.[0] ?? 0);
const lines = [
  'version 3',
  'emuVersion 22020',
  'rerecordCount 0',
  'palFlag 0',
  `romFilename ${basename(romPath).replace(/\.nes$/i, '')}`,
  `romChecksum base64:${md5}`,
  `guid ${String(num).padStart(8, '0')}-0000-4000-8000-${String(num).padStart(12, '0')}`,
  'fourscore 0',
  'microphone 0',
  'port0 1',
  'port1 1',
  'port2 0',
  'FDS 0',
  'NewPPU 0',
  `comment author ${author}`,
  `comment converted from TASVideos publication ${tas || '?'} (BizHawk ${emu}, NesHawk) by game-kit/bin/bk2-to-fm2.mjs, LEAD=${LEAD}`,
];
if (mends.length) lines.push(`comment mended for FCEUX: ${process.env.MEND}`);
lines.push(`length ${out.length}`);
writeFileSync(outPath, lines.join('\n') + '\n' + out.join('\n') + '\n');
console.log(`${rows.length} bk2 rows, ${out.length} frames -> ${outPath}`);
