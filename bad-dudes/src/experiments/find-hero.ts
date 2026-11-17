/**
 * Candidates for the hero's place, from the FCEUX capture over level 1: cells whose value (or a
 * pair lo/hi) minus the camera's x stays on the screen (0-255) and moves, every frame from 600 to
 * 1300, and cells that follow the sprite page's first sprites (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/find-hero.ts
 */
import { readCapture } from '../capture.ts';

const frames: Uint8Array[] = [];
for (const c of readCapture()) {
  if (c.frame >= 600 && c.frame <= 1300) frames.push(c.ram.slice());
  if (c.frame > 1300) break;
}
const cam = (r: Uint8Array) => (r[0x203] << 8) | r[0x202];
const h = (n: number) => n.toString(16).padStart(4, '0');
// Screen x: one cell, 0-255, many values.
for (let a = 0; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x200) continue;
  const v = frames.map((r) => r[a]);
  const distinct = new Set(v).size;
  if (distinct < 40) continue;
  // World x: lo at a, hi at a + k for small k (0x10, 0x20 apart are object tables).
  for (const k of [1, 0x10, 0x20, 0x18, 0x0c, 0x08]) {
    const ok = frames.every((r) => {
      const x = (r[a + k] << 8) | r[a];
      const d = x - cam(r);
      return d >= 0 && d < 256;
    });
    if (ok) console.log(`$${h(a)}/+${k.toString(16)}: world x in view on every frame, ${distinct} values, e.g. ${frames.slice(0, 600).filter((_, i) => i % 100 === 0).map((r) => (r[a + k] << 8) | r[a]).join(' ')}  cam ${frames.filter((_, i) => i % 100 === 0).map(cam).slice(0, 6).join(' ')}`);
  }
}
