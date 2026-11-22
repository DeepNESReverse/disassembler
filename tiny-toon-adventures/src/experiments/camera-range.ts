/**
 * The camera's range per section over the FCEUX capture, in play (`$18` = 5, `$4C` = 8): x `$82:$81`,
 * y `$85:$84` (STATUS §6), beside the map's size (level.ts).
 *   node --experimental-strip-types --no-warnings src/experiments/camera-range.ts
 */
import { readCapture } from '../capture.ts';
import { decodeMap, pairOfPart, section } from '../level.ts';

const r = new Map<number, { x0: number; x1: number; y0: number; y1: number; part: number }>();
for (const c of readCapture()) {
  const m = c.ram;
  if (m[0x18] !== 5 || m[0x4c] !== 8 || !m[0x63a]) continue;
  const s = m[0x63a], x = m[0x81] | (m[0x82] << 8), y = m[0x84] | (m[0x85] << 8);
  const e = r.get(s) ?? { x0: 1e9, x1: -1, y0: 1e9, y1: -1, part: m[0x53] };
  e.x0 = Math.min(e.x0, x), e.x1 = Math.max(e.x1, x), e.y0 = Math.min(e.y0, y), e.y1 = Math.max(e.y1, y);
  r.set(s, e);
}
for (const [s, e] of [...r].sort((a, b) => a[0] - b[0])) {
  const p = pairOfPart(e.part);
  const map = decodeMap(section(s, p), p);
  console.log(`section ${s.toString(16).padStart(2, '0')}: camera x ${e.x0}-${e.x1} y ${e.y0}-${e.y1}; map ${map.w * 8} × ${map.h * 8} (field 256 × 192: x up to ${map.w * 8 - 256}, y up to ${map.h * 8 - 192})`);
}
