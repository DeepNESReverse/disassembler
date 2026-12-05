/**
 * Where on the chapter's map the picture after movie frame f shows (STATUS §4) — the camera check.ts
 * and place.ts share.
 *
 * The game's camera is `$07:$08` (x) and `$09:$0A` (y), world pixels; the NMI scrolls by the shadow
 * cells `$84` (x low), `$3E` bit 0 (x bit 8, the nametable) and `$85` (y, 0-239), which the main loop
 * sets from the camera (`$F87B`; the NMI's `$BBEF`). The picture after frame f is drawn with the
 * scroll the RAM held after frame f − 1 (`experiments/scroll-cells.ts`). The scroll cells give the
 * picture on every play frame but 2 (lag frames, `experiments/camera-cells.ts`); the camera cells
 * themselves are off on 147: on lag frames the camera has already moved and the scroll not, and on a
 * few frames the main loop was caught with `$09:$0A` holding something else (frame 6752: y 152 for
 * 912, chapter 4). So the shown camera is the PPU's own scroll (machine.ts `lineX`/`lineY` of line 0,
 * the same as the shadow cells) lifted to the world place nearest the camera after f − 1 — or after
 * f − 2 when f − 1's camera is a one-frame jump of more than 64 px away from both its neighbours.
 */
export interface Cam {
  x: number;
  y: number;
}
export const cameraOf = (r: Uint8Array): Cam => ({ x: r[7] | (r[8] << 8), y: r[9] | (r[10] << 8) });
const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);

/**
 * The world place of the picture: `scrollX` 0-511 and `scrollY` 0-239 the PPU's (line 0), the camera
 * cells after frames f − 2, f − 1 and f.
 */
export function shownCamera(scrollX: number, scrollY: number, before2: Cam, before: Cam, after: Cam): Cam & { spike: boolean } {
  const far = (a: Cam, b: Cam) => Math.abs(a.x - b.x) > 64 || Math.abs(a.y - b.y) > 64;
  const spike = far(before, before2) && far(before, after);
  const ref = spike ? before2 : before;
  return { x: ref.x + near(scrollX - (ref.x % 512), 512), y: ref.y + near(scrollY - (ref.y % 240), 240), spike };
}
