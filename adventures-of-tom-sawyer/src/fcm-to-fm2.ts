/**
 * The TAS is an old FCEU movie (`.fcm`, version 2, FCEU 0.98.16); FCEUX's movie tools and the
 * capture want `.fm2`. This writes the one from the other the way FCEUX itself converts (its
 * `oldmovie.cpp`, `convert_fcm`): the controller data is a stream of updates, each a byte
 *   bit 7   a command (bits 0-4: 1 reset, 2 power) instead of a button,
 *   bits 5-6 how many bytes of delta follow (little-endian),
 *   bits 3-4 the pad, bits 0-2 the button toggled (A B Select Start Up Down Left Right),
 * the delta being the frames since the update before it. A movie "from reset" gets a soft reset on
 * its first frame, as FCEUX gives it.
 *   node --experimental-strip-types --no-warnings src/fcm-to-fm2.ts <in.fcm> <out.fm2> <publication, e.g. 571M>
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [inPath, outPath, publication = '?'] = process.argv.slice(2);
const pubNo = publication.replace(/\D/g, '').padStart(12, '0').slice(-12);
const f = readFileSync(inPath);
if (f.readUInt32LE(0) !== 0x1a4d4346 || f.readUInt32LE(4) !== 2) throw new Error('not an FCM v2 movie');
const flags = f[8];
const FROM_RESET = 1 << 1;
const PAL = 1 << 2;
const FROM_POWERON = 1 << 3;
const frameCount = f.readUInt32LE(12);
const rerecords = f.readUInt32LE(16);
const dataSize = f.readUInt32LE(20);
const firstFrame = f.readUInt32LE(28);
const md5 = f.subarray(32, 48);
const emuVersion = f.readUInt32LE(48);
const zstr = (at: number) => {
  const end = f.indexOf(0, at);
  return [f.subarray(at, end).toString('latin1'), end + 1] as const;
};
const [romName, afterName] = zstr(52);
const [author] = zstr(afterName);
if (!(flags & (FROM_POWERON | FROM_RESET))) throw new Error('the movie starts from a savestate');
const initReset = !(flags & FROM_POWERON);

const data = f.subarray(firstFrame, firstFrame + dataSize);
let ptr = 0;
const next = () => (ptr < data.length ? data[ptr++] : -1);
const joop = [0, 0, 0, 0];
let framets = 0;
let nextts = 0;
let nextd = -1;
let cmd = 0;
// FCEUX's _addjoy(), line for line.
function addJoy() {
  while (nextts === framets || nextd === -1) {
    if (nextd !== -1) {
      if (nextd & 0x80) {
        const c = nextd & 0x1f;
        if (c === 1) cmd = 1;
        if (c === 2) cmd = 2;
      } else joop[(nextd >> 3) & 3] ^= 1 << (nextd & 7);
    }
    const d = next();
    if (d < 0) return;
    nextts = 0;
    const n = (d >> 5) & 3;
    for (let i = 0; i < n; i++) nextts |= next() << (i * 8);
    if (n === 1 && !nextts) nextts |= next() << 8;
    else if (n === 2 && !nextts) nextts |= next() << 16;
    if (nextd !== -1) framets = 0;
    nextd = d;
  }
  framets++;
}

// FCEU's pad bits A=0 … Right=7; an .fm2 row writes them "RLDUTSBA", right first.
const row = (b: number) => [...'RLDUTSBA'].map((c, k) => (b & (1 << (7 - k)) ? c : '.')).join('');
const rows: string[] = [];
let mask = 0;
for (let i = 0; i < frameCount; i++) {
  cmd = i === 0 && initReset ? 1 : 0;
  addJoy();
  mask |= joop[2] | joop[3];
  rows.push(`|${cmd}|${row(joop[0])}|${row(joop[1])}||`);
}
// FCEU without a four score never read pads 3-4: such updates are dropped, as the game never saw them
// (Baxter's TMNT II movie has A on pad 3 for frames 95 654-95 659).
if (mask) console.warn(`pads 3-4 pressed (mask ${mask.toString(16)}), dropped: no four score`);

const header = [
  'version 3',
  'emuVersion 22020',
  `rerecordCount ${rerecords}`,
  `palFlag ${flags & PAL ? 1 : 0}`,
  `romFilename ${romName}`,
  `romChecksum base64:${Buffer.from(md5).toString('base64')}`,
  `guid 00000000-0000-4000-8000-${pubNo}`,
  'fourscore 0',
  'microphone 0',
  'port0 1',
  'port1 1',
  'port2 0',
  'FDS 0',
  'NewPPU 0',
  `comment author ${author}`,
  `comment converted from TASVideos publication ${publication} (FCM v2, FCEU ${emuVersion.toString(16)}, flags ${flags.toString(16)}) by src/fcm-to-fm2.ts`,
  `length ${rows.length}`,
];
writeFileSync(outPath, header.join('\n') + '\n' + rows.join('\n') + '\n');
console.log(`${rows.length} frames, reset first: ${initReset}, data read ${ptr}/${data.length} -> ${outPath}`);
