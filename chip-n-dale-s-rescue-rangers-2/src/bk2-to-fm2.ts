/**
 * The TAS is a BizHawk movie (NesHawk, `.bk2`); FCEUX plays `.fm2`. This writes the one from the
 * other: the bk2's Input Log rows `|PR|UDLRSsBA|` become `|c|RLDUTSBA|||`, one row
 * per frame, a Power/Reset cell as FCEUX's command bits (1 soft reset, 2 hard reset).
 *   node --experimental-strip-types --no-warnings src/bk2-to-fm2.ts <Input Log.txt> <out.fm2> [author]
 * The bk2 is a zip; unzip it first (its `Input Log.txt` is the input).
 *
 * One empty frame goes in front (`LEAD`): FCEUX's power-on takes a frame more than NesHawk's
 * before the game reads the pad. Without it the title's Start (bk2 frame 10) was missed and the
 * game stayed in its attract loop; with it the run plays (STATUS §2, src/experiments/shift-try.ts).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { romFile } from './rom.ts';

const [logPath, outPath, author = 'Tegron & feos'] = process.argv.slice(2);
const rows = readFileSync(logPath, 'utf8')
  .split(/\r?\n/)
  .filter((l) => l.startsWith('|'));

// BizHawk's order U D L R S s B A; FCEUX's R L D U T S B A.
const fromBk = (s: string) => {
  const on = (i: number) => s[i] !== undefined && s[i] !== '.' && s[i] !== ' ';
  return [3, 2, 1, 0, 4, 5, 6, 7].map((i, k) => (on(i) ? 'RLDUTSBA'[k] : '.')).join('');
};

const LEAD = Number(process.env.LEAD ?? 1);
const out: string[] = new Array(LEAD).fill('|0|........|||');
for (const r of rows) {
  const [, cmd = '..', p1 = '........', p2 = '........'] = r.split('|');
  const c = (cmd[0] !== '.' ? 2 : 0) | (cmd[1] !== '.' ? 1 : 0);
  out.push(`|${c}|${fromBk(p1)}|${p2 ? fromBk(p2) : ''}||`);
}

// FCEUX's romChecksum is the MD5 of the PRG+CHR, past the 16-byte header.
const md5 = createHash('md5').update(romFile().subarray(16)).digest('base64');
const header = [
  'version 3',
  'emuVersion 22020',
  'rerecordCount 0',
  'palFlag 0',
  "romFilename Chip 'n Dale - Rescue Rangers 2 (USA)",
  `romChecksum base64:${md5}`,
  'guid 6418C2D2-0000-4000-8000-000000006418',
  'fourscore 0',
  'microphone 0',
  'port0 1',
  'port1 0',
  'port2 0',
  'FDS 0',
  'NewPPU 0',
  `comment author ${author}`,
  'comment converted from TASVideos publication 6418M (BizHawk 2.10, NesHawk) by src/bk2-to-fm2.ts',
  `length ${out.length}`,
];
writeFileSync(outPath, header.join('\n') + '\n' + out.join('\n') + '\n');
console.log(`${out.length} frames -> ${outPath}`);
