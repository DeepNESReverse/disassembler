/**
 * The toad's path over the maps (STATUS §4): per movie frame (the FCEUX capture's RAM, which this
 * NES's run matches, STATUS §3) player 1's place on the map — x `$03EE:$03FD` (Objects_Xpos), y the
 * ground's `$040C:$041B` (Objects_Ypos) less the height `$042A:$0439` (Objects_Zpos): where the
 * feet are drawn (frame 2 499: Rash's feet at screen 230, 143 = x - camera, y - z - camera) —
 * while the slot holds a toad (`$03C1` not 0) on a level the page has. Cut where it jumps.
 *   node --experimental-strip-types --no-warnings src/trail.ts   → out/levels/tas.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { readCapture } from './capture.ts';

const MAPS: { n: number; id: number; room: number | null }[] = JSON.parse(readFileSync('out/levels/maps.json', 'utf8')).levels;
const trails = new Map<number, [number, number, number][][]>();
const frames = new Map<number, number>();
let last: [number, number, number] | null = null;
let lastN = 0;
for (const c of readCapture()) {
  const r = c.ram;
  const id = r[0x10];
  const room = id === 0x08 ? r[0xf0] + 1 : null;
  const e = MAPS.find((l) => l.id === id && (room === null || l.room === room));
  if (!e || !r[0x3c1]) {
    last = null;
    continue;
  }
  const x = (r[0x3ee] << 8) | r[0x3fd];
  const y = ((((r[0x40c] << 8) | r[0x41b]) - ((r[0x42a] << 8) | r[0x439])) << 16) >> 16;
  const pt: [number, number, number] = [x, y, c.frame];
  frames.set(e.n, (frames.get(e.n) ?? 0) + 1);
  if (!trails.has(e.n)) trails.set(e.n, []);
  const segs = trails.get(e.n)!;
  if (!last || e.n !== lastN || c.frame - last[2] > 2 || Math.abs(x - last[0]) > 24 || Math.abs(y - last[1]) > 24) segs.push([]);
  segs[segs.length - 1].push(pt);
  last = pt;
  lastN = e.n;
}
const levels: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
for (const [n, segs] of trails) levels[n] = { segments: segs.filter((g) => g.length > 1), frames: frames.get(n) ?? 0 };
writeFileSync(
  'out/levels/tas.json',
  JSON.stringify({
    source: "feos, Alyosha and Samsara's warpless TAS (TASVideos 3124M, fceux/feos-alyosha-samsara-battletoads.fm2), captured in FCEUX; the run on the headless NES is in step with it",
    levels,
  }) + '\n',
);
for (const [n, l] of Object.entries(levels)) console.log(`page level ${n}: ${l.frames} frames, ${l.segments.length} segments`);
