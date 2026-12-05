/**
 * The maps the page shows: the five stages in the game's order (`$0061` = 0-4), named by their place
 * ("Stage 1"…"Stage 5": the game names none, STATUS §2). Each stage is the stretch of the one map its
 * field shows: from its first scrolling camera (the game's own, visit.ts STAGES) to the camera it lands
 * on, 256 px wide; the picture's top is the far end. A map line is (camera & $7FFF) + CAMERA_TO_FIELD
 * + the field line (check.ts), so a stage from camera `from` down to `to` is lines
 * [to + 18, from + 18 + 194): its last field and its first are both in it whole.
 *
 * - **The joins**: stages 1-4 land on a runway and the next stage takes off from the same camera
 *   (STATUS §3), so a stage's top 194 lines (its last field, the runway) are the next stage's bottom
 *   194 lines (its first field): drawn in both, as the player sees them in both.
 * - **Stage 5** stops under the bomber at `$82DF`; once it is destroyed the field flies on to `$8000`,
 *   the camera wraps to `$D0DF` and row `$50D` comes on above row 0, and the plane lands on stage 1's
 *   last runway at `$CF62` (visit.ts 5 --drain). Its picture goes on to there: the sea of rows 0-13
 *   with stage 1's end above it, as the field shows it (`camera` gives the wrap).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/stage-<n>.png + maps.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { CAMERA_TO_FIELD, FIELD_LINES, WRAP_TO, cameraLine, decodeMap } from './level.ts';
import { WIDTH, drawLines } from './render.ts';
import { STAGES } from './visit.ts';

export interface StageSpan {
  n: number;
  /** The first scrolling camera (the game's own) and the landing camera. */
  from: number;
  to: number;
  /** The camera wraps (`$8000` → `$D0DF`) on the way: stage 5. */
  wraps: boolean;
  /** The unwrapped map lines of the picture, [top, bottom). */
  top: number;
  bottom: number;
}

export const SPANS: StageSpan[] = STAGES.map((s, i) => {
  const wraps = s.n === 5;
  const to = wraps ? STAGES[1].camera : STAGES[i + 1].camera; // stage 5 lands where stage 2 takes off
  return {
    n: s.n,
    from: s.camera,
    to,
    wraps,
    top: cameraLine(to, wraps) + CAMERA_TO_FIELD,
    bottom: cameraLine(s.camera, false) + CAMERA_TO_FIELD + FIELD_LINES,
  };
});

export const stageFile = (n: number) => `stage-${n}.png`;

const hex = (v: number) => `$${v.toString(16).toUpperCase()}`;

export const LEVELS = SPANS.map((s) => {
  const h = s.bottom - s.top;
  return {
    n: s.n,
    label: `Stage ${s.n}`,
    w: WIDTH,
    h,
    pieces: [{ id: `stage-${s.n}`, label: `Stage ${s.n}`, src: stageFile(s.n), x: 0, y: 0, w: WIDTH, h }],
    camera: [s.from, s.to],
    ...(s.wraps ? { wrap: [0x8000, WRAP_TO] } : {}),
  };
});

if (import.meta.url === `file://${process.argv[1]}`) {
  const map = decodeMap();
  mkdirSync('out/levels', { recursive: true });
  for (const s of SPANS) {
    const { w, h, px } = drawLines(map, s.top, s.bottom);
    writeFileSync(`out/levels/${stageFile(s.n)}`, encodePng(px, w, h, 1));
    console.log(`Stage ${s.n}: camera ${hex(s.from)} → ${hex(s.to)}${s.wraps ? ' (through the wrap $8000 → $D0DF)' : ''}, lines ${s.top}…${s.bottom - 1}: ${w}×${h}`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
}
