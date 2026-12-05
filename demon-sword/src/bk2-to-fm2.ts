/**
 * The TAS is a BizHawk movie (NesHawk, `.bk2`; TASVideos 6782M, itself imported from an FCEUX
 * `.fm2`); FCEUX plays `.fm2`. This writes the one from the other: the bk2's Input Log rows
 * `|PR|UDLRSsBA|UDLRSsBA|` become `|c|RLDUTSBA|RLDUTSBA||`, one row per frame, a Power/Reset cell as
 * FCEUX's command bits (1 soft reset, 2 hard reset).
 *   LEAD=1 MEND=row:k,… node --experimental-strip-types --no-warnings src/bk2-to-fm2.ts <Input Log.txt> <rom.nes> <out.fm2> [author]
 * `LEAD` empty frames go in front (default 1: FCEUX's power-on takes a frame more than NesHawk's);
 * `MEND=row:k` puts k empty rows before that row (an index into the rows, the lead included).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [logPath, romPath, outPath, author = 'Xipo & Alyosha'] = process.argv.slice(2);
const rows = readFileSync(logPath, 'utf8')
  .split(/\r?\n/)
  .filter((l) => l.startsWith('|'));

// BizHawk's order U D L R S s B A; FCEUX's R L D U T S B A.
const fromBk = (s: string) => {
  const on = (i: number) => s[i] !== '.' && s[i] !== ' ';
  return [3, 2, 1, 0, 4, 5, 6, 7].map((i, k) => (on(i) ? 'RLDUTSBA'[k] : '.')).join('');
};

const LEAD = Number(process.env.LEAD ?? 1);
const out: string[] = new Array(LEAD).fill('|0|........|........||');
for (const r of rows) {
  const [, cmd = '..', p1 = '........', p2 = '........'] = r.split('|');
  const c = (cmd[0] !== '.' ? 2 : 0) | (cmd[1] !== '.' ? 1 : 0);
  out.push(`|${c}|${fromBk(p1)}|${fromBk(p2)}||`);
}
const mends = (process.env.MEND ?? '').split(',').filter(Boolean).map((x) => x.split(':').map(Number));
for (const [row, k] of [...mends].sort((a, b) => b[0] - a[0])) out.splice(row, 0, ...new Array(k).fill('|0|........|........||'));

// FCEUX's romChecksum is the MD5 of the PRG+CHR, past the 16-byte header.
const md5 = createHash('md5').update(readFileSync(romPath).subarray(16)).digest('base64');
const header = [
  'version 3',
  'emuVersion 22020',
  'rerecordCount 18042',
  'palFlag 0',
  'romFilename Demon Sword (USA)',
  `romChecksum base64:${md5}`,
  'guid 67820000-0000-4000-8000-000000006782',
  'fourscore 0',
  'microphone 0',
  'port0 1',
  'port1 1',
  'port2 0',
  'FDS 0',
  'NewPPU 0',
  `comment author ${author}`,
  `comment converted from TASVideos publication 6782M (BizHawk 2.10, NesHawk) by src/bk2-to-fm2.ts, LEAD=${LEAD}${process.env.MEND ? ` MEND=${process.env.MEND}` : ''}`,
  `length ${out.length}`,
];
writeFileSync(outPath, header.join('\n') + '\n' + out.join('\n') + '\n');
console.log(`${outPath}: ${out.length} frames (lead ${LEAD}, ${rows.length} from the bk2)`);
