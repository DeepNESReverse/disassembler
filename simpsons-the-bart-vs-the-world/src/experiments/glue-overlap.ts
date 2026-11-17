/**
 * Where two maps of one world overlap (STATUS §8's offsets: map $F at 4608, 480 in the world of $E,
 * map 4 at 0, 1440 in the world of 3, map 6 at 3072, 480 in the world of 5): per 256 × 240 screen
 * of the overlap, how many pixels the two pictures share, and how many colours each has there
 * (1 = a blank screen).
 *   node --experimental-strip-types --no-warnings src/experiments/glue-overlap.ts
 */
import { drawMap } from '../render.ts';

const PAIRS: [number, number, number, number][] = [[0x0e, 0x0f, 4608, 480], [0x03, 0x04, 0, 1440], [0x05, 0x06, 3072, 480]];
for (const [a, b, ox, oy] of PAIRS) {
  const A = drawMap(a), B = drawMap(b);
  const x0 = Math.max(0, ox), y0 = Math.max(0, oy), x1 = Math.min(A.width, ox + B.width), y1 = Math.min(A.height, oy + B.height);
  console.log(`maps ${a.toString(16)} + ${b.toString(16)} at ${ox}, ${oy}: overlap x ${x0}-${x1}, y ${y0}-${y1}`);
  for (let sy = y0; sy < y1; sy += 240) for (let sx = x0; sx < x1; sx += 256) {
    let same = 0, n = 0;
    const ca = new Set<number>(), cb = new Set<number>();
    for (let y = sy; y < Math.min(sy + 240, y1); y++) for (let x = sx; x < Math.min(sx + 256, x1); x++) {
      const pa = A.pixels[y * A.width + x], pb = B.pixels[(y - oy) * B.width + (x - ox)];
      ca.add(pa); cb.add(pb); n++; if (pa === pb) same++;
    }
    console.log(`  screen at ${sx}, ${sy}: ${((100 * same) / n).toFixed(1)} % same; colours ${a.toString(16)} ${ca.size}, ${b.toString(16)} ${cb.size}`);
  }
}
