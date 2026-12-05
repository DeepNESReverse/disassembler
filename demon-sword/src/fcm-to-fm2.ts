/**
 * Xipo's older publication (TASVideos 1163M, FCEU 0.98.25) is an `.fcm`; FCEUX plays `.fm2`. This
 * writes the one from the other.
 *   LEAD=0 node --experimental-strip-types --no-warnings src/fcm-to-fm2.ts <movie.fcm> <rom.nes> <out.fm2> [author]
 *
 * FCM v2: a 64-byte header (frames at +0x0C, rerecords +0x10, controller data offset +0x1C, the
 * ROM's MD5 at +0x20), then the controller data as updates. An update byte: bit 7 = command
 * (bits 0-4: 1 reset, 2 power) else a button toggle (bits 3-4 the pad, bits 0-2 the button,
 * A B Select Start Up Down Left Right); bits 5-6 = how many little-endian bytes of delta follow,
 * the frames that pass, with the pads as they are, before the update applies.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [fcmPath, romPath, outPath, author = 'Xipo'] = process.argv.slice(2);
const b = readFileSync(fcmPath);
if (b.toString('latin1', 0, 4) !== 'FCM\x1a') throw new Error('not an FCM');
const frames = b.readUInt32LE(0x0c);
const rerecords = b.readUInt32LE(0x10);
const dataAt = b.readUInt32LE(0x1c);
const flags = b[8];

const pads = [0, 0, 0, 0];
const cmdAt = new Map<number, number>();
const rows: string[] = [];
// FCEUX's .fm2 order R L D U T S B A; the FCM's button index 0..7 is A B Select Start Up Down Left Right.
const fm2 = (p: number) => 'RLDUTSBA'.split('').map((c, k) => ((p >> (7 - k)) & 1 ? c : '.')).join('');
const toFm2Bits = (p: number) => {
  // fcm bit i (A=0 … Right=7) → fm2 bit (A=0 B=1 S=2 T=3 U=4 D=5 L=6 R=7), the same order.
  return p;
};
const emit = () => rows.push(`|${cmdAt.get(rows.length) ?? 0}|${fm2(toFm2Bits(pads[0]))}|${fm2(toFm2Bits(pads[1]))}||`);
let i = dataAt;
while (i < b.length && rows.length < frames) {
  const u = b[i++];
  const n = (u >> 5) & 3;
  let delta = 0;
  for (let k = 0; k < n; k++) delta |= b[i++] << (8 * k);
  for (let k = 0; k < delta && rows.length < frames; k++) emit();
  if (u & 0x80) {
    const c = u & 0x1f;
    if (rows.length === 0) continue; // the power-on the movie starts from: FCEUX powers on anyway
    if (c === 1) cmdAt.set(rows.length, 1);
    else if (c === 2) cmdAt.set(rows.length, 2);
  } else {
    pads[(u >> 3) & 3] ^= 1 << (u & 7);
  }
}
while (rows.length < frames) emit();

const LEAD = Number(process.env.LEAD ?? 0);
const out = [...new Array(LEAD).fill('|0|........|........||'), ...rows];
const md5 = createHash('md5').update(readFileSync(romPath).subarray(16)).digest('base64');
const header = [
  'version 3',
  'emuVersion 22020',
  `rerecordCount ${rerecords}`,
  'palFlag 0',
  'romFilename Demon Sword (USA)',
  `romChecksum base64:${md5}`,
  'guid 11630000-0000-4000-8000-000000001163',
  'fourscore 0',
  'microphone 0',
  'port0 1',
  'port1 1',
  'port2 0',
  'FDS 0',
  'NewPPU 0',
  `comment author ${author}`,
  `comment converted from TASVideos publication 1163M (FCEU 0.98.25 .fcm, flags ${flags.toString(16)}) by src/fcm-to-fm2.ts, LEAD=${LEAD}`,
  `length ${out.length}`,
];
writeFileSync(outPath, header.join('\n') + '\n' + out.join('\n') + '\n');
console.log(`${outPath}: ${out.length} frames (lead ${LEAD}, ${frames} in the fcm, data ${i - dataAt} of ${b.length - dataAt} bytes read, commands ${[...cmdAt].join(' ')})`);
