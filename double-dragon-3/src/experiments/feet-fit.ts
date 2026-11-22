/**
 * Where the player's feet are on the map: on every 61st frame in play, the lowest line of the sprites
 * the drawer wrote for slot 0 (`$1A` = 0 when the sprite page is written, objects-table.ts) against
 * depth `$CB:$D5` + height `$DF:$E9` and the camera y: FEET = (the feet's map y) + up − the map's height,
 * where the map y of screen line l is height − 240 − camera y + l. Prints how often each FEET comes.
 *   node --experimental-strip-types --no-warnings src/experiments/feet-fit.ts
 */
import { Run } from '../run.ts';
import { cameraOf } from '../camera.ts';

const run = new Run();
const m = run.m;
const owner = new Int8Array(64).fill(-1);
const sent = new Int8Array(64);
const page = new Uint8Array(256);
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = m.ram[0x1a];
  if (a === 0x4014) {
    page.set(m.ram.subarray(0x200, 0x300));
    sent.set(owner);
  }
};
const count = new Map<number, number>();
for (let f = 1100; f < run.pads.length; f += 61) {
  run.to(f);
  if (!(m.lineMask[100] & 0x18)) continue;
  const r = m.ram;
  let low = -1;
  for (let i = 0; i < 64; i++) if (sent[i] === 0 && page[i * 4] < 0xef) low = Math.max(low, page[i * 4] + 1 + 8);
  if (low < 0) continue;
  const c = cameraOf(m);
  const up = (r[0xcb] | (r[0xd5] << 8)) + (r[0xdf] | (r[0xe9] << 8));
  const feet = -240 - c.y + low + up;
  count.set(feet, (count.get(feet) ?? 0) + 1);
}
console.log([...count].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k}: ${n}`).join('  '));
