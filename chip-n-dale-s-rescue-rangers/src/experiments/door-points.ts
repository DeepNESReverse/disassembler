/**
 * Where Chip leaves through each door the run takes and where he comes out (STATUS §13): over the
 * FCEUX capture, every jump of his place of more than 64 px in a frame (a door moves him across the
 * grid; the camera's cell `$22` may step a row, zone G's door into the slot machine) — his place (`$0500:$04F0`,
 * `$0520 × 240 + $0510`) on the last frame in the old cell and the first in the new one, each also
 * within its screen — beside the transition's own arrival in the tables (`$E73B,X` → `$04F0`,
 * `$E723,X` → `$0510`, `$E590-$E5DB`) for the door cell's flag.
 * → out/levels/doors.json: per zone, per door cell, where Chip leaves it (x, y in its screen) — read
 * by src/compose.ts to line the doors' rooms up.
 *   node --experimental-strip-types --no-warnings src/experiments/door-points.ts
 */
import { writeFileSync } from 'node:fs';
import { readCapture } from '../capture.ts';
import { fixed, inPlay, zone, ZONES, ZONE_NAMES } from '../level.ts';

const zones = Array.from({ length: ZONES }, (_, z) => zone(z));
const doors: Record<number, Record<number, { x: number; y: number; frame: number }>> = {};
let prev: { z: number; c: number; x: number; y: number; f: number } | null = null;
for (const cap of readCapture()) {
  const r = cap.ram;
  const z = r[0x31];
  if (z >= ZONES || !inPlay(r)) {
    prev = null;
    continue;
  }
  const zn = zones[z];
  const c = r[0x22];
  const x = (r[0x500] << 8) | r[0x4f0];
  const y = r[0x520] * 240 + r[0x510];
  if (prev && prev.z === z && c !== prev.c) {
    if (Math.abs(x - prev.x) > 64 || Math.abs(y - prev.y) > 64) {
      const doorFlag = zn.flags[prev.c] & 0x1f;
      const t = doorFlag ? fixed(0xe662 + doorFlag) : -1;
      if (doorFlag) (doors[z] ??= {})[prev.c] ??= { x: prev.x % 256, y: prev.y % 240, frame: cap.frame };
      console.log(
        `zone ${ZONE_NAMES[z]} frame ${cap.frame}: cell ${prev.c} (flag $${zn.flags[prev.c].toString(16)}) → ${c}` +
          ` | out at ${prev.x},${prev.y} (in its screen ${prev.x % 256},${prev.y % 240})` +
          ` | in at ${x},${y} (${x % 256},${y % 240})` +
          ` | tables: to ${t}, x ${doorFlag ? fixed(0xe73b + doorFlag) : '-'}, y ${doorFlag ? fixed(0xe723 + doorFlag) : '-'}`,
      );
    }
  }
  prev = { z, c, x, y, f: cap.frame };
}
writeFileSync('out/levels/doors.json', JSON.stringify(doors, null, 1) + '\n');
