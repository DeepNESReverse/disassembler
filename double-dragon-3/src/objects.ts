/**
 * The areas' scripts (STATUS §7), as the game steps through them (PRG bank 12 at `$8000`):
 *
 * - `$992D + 2 × area` points at the area's table of step records (up to the next area's table);
 *   `$0423` is the step, `$0424` its command (the record's byte 0), run by `$8F18` through the
 *   handlers at `$8F6D` (and `$8FA5` for commands ≥ `$80`).
 * - A wave (commands `$00` and `$09`): the record's byte 10 is the enemies' sprite CHR bank (`$0499`,
 *   `$903F`), byte 11 the kind both enemy slots get (`$9047`: `STA $C1,X; STA $C2,X`), byte 12 how
 *   many the wave sends (`$9004`, through the table at `$902F` when one player is left alone).
 *
 *   node --experimental-strip-types --no-warnings src/objects.ts   → the waves, area by area
 */
import { PRG } from './level.ts';

const b12 = (a: number) => PRG[0x18000 + (a - 0x8000)];
const w12 = (a: number) => b12(a) | (b12(a + 1) << 8);

export interface Step {
  area: number;
  step: number;
  /** The record's CPU address in bank 12. */
  at: number;
  command: number;
}
export interface Wave extends Step {
  kind: number;
  bank: number;
  count: number;
}

export function steps(area: number): Step[] {
  const at = w12(0x992d + 2 * area);
  const next = w12(0x992d + 2 * area + 2);
  return [...Array((next - at) >> 1)].map((_, k) => {
    const rec = w12(at + 2 * k);
    return { area, step: k, at: rec, command: b12(rec) };
  });
}

export function waves(area: number): Wave[] {
  return steps(area)
    .filter((s) => s.command === 0x00 || s.command === 0x09)
    .map((s) => ({ ...s, bank: b12(s.at + 10), kind: b12(s.at + 11), count: b12(s.at + 12) }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = (v: number) => v.toString(16).padStart(2, '0');
  for (let area = 0; area < 15; area++) {
    const list = waves(area);
    console.log(`area ${area}: ${steps(area).length} steps; waves ${list.map((w) => `${w.step}:${h(w.kind)}×${w.count}`).join(' ') || '-'}`);
  }
}
