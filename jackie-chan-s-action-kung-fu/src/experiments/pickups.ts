/**
 * What the player touched when a pickup cell changed in the FCEUX capture (STATUS §9): on each frame
 * the lives `$07E0` go up, the heart `$07E4` is set, the character `$2B` changes or the keys `$07E2`
 * go up, the slots (kind `$0440,X`) that were drawn within 24 px of the player (slot $0F, screen x
 * `$0420,X`, y `$0410,X`) the frame before and are gone or changed after.
 *   node --experimental-strip-types --no-warnings src/experiments/pickups.ts
 */
import { readCapture } from '../capture.ts';

let prev: Uint8Array | null = null;
for (const c of readCapture()) {
  const r = c.ram;
  if (prev) {
    const what: string[] = [];
    if (r[0x7e0] > prev[0x7e0]) what.push(`lives ${prev[0x7e0]}→${r[0x7e0]}`);
    if (r[0x7e4] !== prev[0x7e4]) what.push(`heart ${prev[0x7e4]}→${r[0x7e4]}`);
    if (r[0x2b] !== prev[0x2b]) what.push(`character ${prev[0x2b]}→${r[0x2b]}`);
    if (r[0x7e2] > prev[0x7e2]) what.push(`keys ${prev[0x7e2]}→${r[0x7e2]}`);
    if (what.length) {
      const near: string[] = [];
      for (let x = 0; x < 0x0f; x++) {
        const k = prev[0x440 + x];
        if (!k || !prev[0x400 + x]) continue;
        const dx = Math.abs(prev[0x420 + x] - prev[0x42f]), dy = Math.abs(prev[0x410 + x] - prev[0x41f]);
        if (dx < 32 && dy < 40) near.push(`slot ${x} kind ${k.toString(16)}${r[0x440 + x] !== k || !r[0x400 + x] ? ' (gone)' : ''}`);
      }
      console.log(`${c.frame}: ${what.join(', ')}; part ${r[0x53].toString(16)} section ${r[0x63a].toString(16)} $4C ${r[0x4c].toString(16)}; near: ${near.join(', ') || '-'}`);
    }
  }
  prev = r.slice();
}
