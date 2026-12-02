/**
 * Writes pads as an FCEUX movie (.fm2) for this cartridge, so our own runs play in FCEUX as a TAS
 * would and every tool that reads a movie (run.ts) reads them.
 */
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { romFile } from './rom.ts';

const ORDER = [128, 64, 32, 16, 8, 4, 2, 1]; // R L D U T S B A
export function writeFm2(path: string, pads: number[], comment = 'our own run') {
  const rom = romFile();
  const sum = createHash('md5').update(rom.subarray(16)).digest('base64');
  const head = [
    'version 3', 'emuVersion 20606', 'rerecordCount 0', 'palFlag 0', 'romFilename Thexder (Japan)',
    `romChecksum base64:${sum}`, 'guid 00000000-0000-0000-0000-000000000000', 'fourscore 0', 'microphone 0',
    'port0 1', 'port1 0', 'port2 0', 'FDS 0', 'NewPPU 0', `comment ${comment}`,
  ];
  const rows = ['|1|........|||', ...pads.map((p) => `|0|${ORDER.map((b, i) => (p & b ? 'RLDUTSBA'[i] : '.')).join('')}|||`)];
  writeFileSync(path, head.join('\n') + '\n' + rows.join('\n') + '\n');
}
