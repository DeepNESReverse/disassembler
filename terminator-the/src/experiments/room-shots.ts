/**
 * Go into every door of the police station headless (the user, 2026-12-06): from the TAS's state in
 * the start half (frame 15 100), the hero put in front of a door (object 0: x $0659/$064D, y $0671,
 * on the screen $0521; the copies $05D9…, $05E6; the camera $0738/$0739, $0425/$0426), Up held; once the camera
 * has jumped (a room ≥ 3840, a passage, another place) and WAIT frames passed (120), the screen saved —
 * with the things lying there, the sprites — and the objects' slots printed.
 *   node --experimental-strip-types --no-warnings src/experiments/room-shots.ts [door …]   (place:x:up|low)
 *   → out/rooms/<place>-<x>-<floor>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const UP = 0x10;
const BASE = 15100;
const DOORS = (process.argv.slice(2).length
  ? process.argv.slice(2)
  : [
      'start half:225:up', 'start half:481:up', 'start half:993:up', 'start half:1505:up', 'start half:497:low', 'start half:1009:low', 'start half:1521:low',
      'other half:225:up', 'other half:465:up', 'other half:993:up', 'other half:1505:up', 'other half:497:low', 'other half:1009:low', 'other half:1521:low',
      'start half:728:up', 'other half:728:up',
      'portraits:222:up', 'lift:222:up', 'burning door:222:up',
    ]
).map((s) => {
  const [place, x, floor] = s.split(':');
  return { place, x: Number(x), up: floor === 'up' };
});

const place = (cam: number) =>
  cam < 1536 ? 'other half' : cam < 3072 ? 'start half' : cam < 3840 ? ['portraits', 'lift', 'burning door'][(cam - 3072) >> 8] : ['cabinets', 'desk', 'fire'][Math.min(2, (cam - 3840) >> 8)];

mkdirSync('out/rooms', { recursive: true });
mkdirSync('out/levels/rooms', { recursive: true });
const manifest: { key: string; type: string; src: string }[] = [];
for (const d of DOORS) {
  const run = new Run();
  run.to(BASE);
  const m = run.m;
  const r = m.ram;
  // A passage's door: the passage's screen (3072 + 256 k), its floor (y 152).
  const k = ['portraits', 'lift', 'burning door'].indexOf(d.place);
  const hx = k >= 0 ? 3072 + 256 * k + d.x : (d.place === 'start half' ? 1536 : 0) + d.x;
  const cam = k >= 0 ? 3072 + 256 * k : Math.max(d.place === 'start half' ? 1536 : 0, Math.min(hx - 128, (d.place === 'start half' ? 3072 : 1536) - 256));
  // The hero is object 0: x $0659 (low) / $064D (high), y $0671, his x on the screen $0521 (the
  // camera = his x − $0521, $F7CB); the copies ($05D9…, $05E6) follow from them.
  for (const [lo, hi] of [[0x659, 0x64d], [0x5d9, 0x5da], [0x5e3, 0x5e4], [0x5e8, 0x5e9]]) (r[lo] = hx & 255), (r[hi] = hx >> 8);
  r[0x671] = r[0x5e6] = k >= 0 ? 152 : d.up ? 104 : 216;
  r[0x521] = hx - cam;
  (r[0x738] = cam & 255), (r[0x739] = cam >> 8), (r[0x425] = cam & 255), (r[0x426] = cam >> 8);
  const pads = (run as unknown as { pads: number[] }).pads;
  let went = -1;
  const WAIT = Number(process.env.WAIT ?? 120);
  for (let k = 1; k <= 400; k++) {
    pads[BASE + k] = k <= 40 ? UP : 0;
    run.to(BASE + k, { replay: true });
    const c = r[0x738] | (r[0x739] << 8);
    if (went < 0 && Math.abs(c - cam) > 40) went = k;
    if (went >= 0 && k - went >= WAIT) break;
  }
  const c = r[0x738] | (r[0x739] << 8);
  const name = `${d.place.replace(' ', '-')}-${d.x}-${d.up ? 'up' : 'low'}`;
  if (went < 0) {
    console.log(`${name}: did not go in (camera ${c}, hero ${r[0x5d9] | (r[0x5da] << 8)},${r[0x5e6]})`);
    continue;
  }
  // The hero out of the picture: put under the screen for two frames (his sprites drawn off it).
  const keep = r[0x671];
  for (let k = 1; k <= 2; k++) {
    r[0x671] = 250;
    r[0x5e6] = 250;
    pads[run.frame + 1] = 0;
    run.to(run.frame + 1, { replay: true });
  }
  void keep;
  writeFileSync(`out/rooms/${name}.png`, encodePng(m.ppu.pixels, 256, 240, 1));
  const into = place(c);
  if (['cabinets', 'desk', 'fire'].includes(into)) {
    // For the 3D sketch: the field (lines 32-239) as the room's picture behind this door.
    writeFileSync(`out/levels/rooms/${name}.png`, encodePng(m.ppu.pixels.subarray(32 * 256, 240 * 256), 256, 208, 1));
    manifest.push({ key: `${d.place}@${d.x}/${d.up ? 'up' : 'low'}`, type: into, src: `rooms/${name}.png` });
  }
  const objs: string[] = [];
  for (let x = 1; x < 12; x++) if (r[0x5f9 + x]) objs.push(`#${x} type ${r[0x611 + x].toString(16)} at ${r[0x659 + x] | (r[0x64d + x] << 8)},${r[0x671 + x]}`);
  console.log(`${name}: into ${place(c)} (camera ${c}) — ${objs.join('; ') || 'no objects'}`);
}
writeFileSync('out/levels/rooms/rooms.json', JSON.stringify(manifest, null, 1) + '\n');
console.log(`out/levels/rooms/rooms.json: ${manifest.length} rooms`);

